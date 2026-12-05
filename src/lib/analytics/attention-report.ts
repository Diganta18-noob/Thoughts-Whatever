import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getStartDate, type Period } from "@/lib/analytics";

/**
 * Turns "attention" beacons (see components/analytics/attention-tracker.tsx)
 * into the reader-attention report: how long people really read, how far they
 * get, and which paragraphs hold or lose them.
 */

export type AttentionPieceSummary = {
  pieceId: string;
  titleBn: string;
  slug: string;
  kind: string;
  readers: number;
  avgEngagedSec: number;
  medianEngagedSec: number;
  avgDepth: number;
  readThroughRate: number; // % of readers who reached the end (depth ≥ 90)
};

export type AttentionBlock = {
  index: number;
  text: string;
  avgSec: number; // average seconds per reader who had the piece open
  reachPct: number; // % of readers who got to this block
  heat: number; // 0–1, relative to the most-read block
};

export type PieceAttentionReport = {
  piece: { id: string; titleBn: string; slug: string; kind: string };
  readers: number;
  avgEngagedSec: number;
  medianEngagedSec: number;
  readThroughRate: number;
  blocks: AttentionBlock[];
  biggestDropAt: { index: number; text: string; lostPct: number } | null;
  layoutChanged: boolean;
};

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function periodWhere(period: Period) {
  const start = getStartDate(period);
  return start ? Prisma.sql`AND "createdAt" >= ${start}` : Prisma.empty;
}

/** One row per piece: engaged time, depth and read-through, from real reading time. */
export async function getAttentionOverview(period: Period = "30d"): Promise<AttentionPieceSummary[]> {
  const sessions = await prisma.$queryRaw<
    Array<{ pieceId: string; sessionId: string; active: bigint | number; depth: number | null }>
  >`
    SELECT "pieceId", "sessionId",
           SUM(COALESCE(("metadata"->>'activeMs')::bigint, 0)) AS active,
           MAX(COALESCE(("metadata"->>'depth')::int, 0)) AS depth
    FROM "AnalyticsEvent"
    WHERE "eventType" = 'attention' AND "pieceId" IS NOT NULL
    ${periodWhere(period)}
    GROUP BY "pieceId", "sessionId"
  `;

  const byPiece = new Map<string, { secs: number[]; depths: number[] }>();
  for (const row of sessions) {
    const secs = Math.round(Number(row.active) / 1000);
    if (secs < 3) continue; // a bounce, not a read
    const entry = byPiece.get(row.pieceId) ?? { secs: [], depths: [] };
    entry.secs.push(secs);
    entry.depths.push(Number(row.depth ?? 0));
    byPiece.set(row.pieceId, entry);
  }

  const pieces = await prisma.piece.findMany({
    where: { id: { in: [...byPiece.keys()] } },
    select: { id: true, titleBn: true, slug: true, kind: true },
  });

  return pieces
    .map((p) => {
      const { secs, depths } = byPiece.get(p.id)!;
      const readers = secs.length;
      return {
        pieceId: p.id,
        titleBn: p.titleBn,
        slug: p.slug,
        kind: p.kind,
        readers,
        avgEngagedSec: Math.round(secs.reduce((a, b) => a + b, 0) / readers),
        medianEngagedSec: median(secs),
        avgDepth: Math.round(depths.reduce((a, b) => a + b, 0) / readers),
        readThroughRate: Math.round((depths.filter((d) => d >= 90).length / readers) * 100),
      };
    })
    .sort((a, b) => b.readers - a.readers || b.avgEngagedSec - a.avgEngagedSec);
}

/** Site-wide engaged time, for the headline cards. */
export function attentionTotals(overview: AttentionPieceSummary[]) {
  const readers = overview.reduce((a, p) => a + p.readers, 0);
  const weighted = (key: "avgEngagedSec" | "readThroughRate" | "avgDepth") =>
    readers ? Math.round(overview.reduce((a, p) => a + p[key] * p.readers, 0) / readers) : 0;
  return {
    readers,
    avgEngagedSec: weighted("avgEngagedSec"),
    readThroughRate: weighted("readThroughRate"),
    avgDepth: weighted("avgDepth"),
  };
}

type AttentionRow = { sessionId: string; metadata: Prisma.JsonValue; createdAt: Date };

export async function getPieceAttention(pieceId: string, period: Period = "30d"): Promise<PieceAttentionReport | null> {
  const piece = await prisma.piece.findUnique({
    where: { id: pieceId },
    select: { id: true, titleBn: true, slug: true, kind: true },
  });
  if (!piece) return null;

  const start = getStartDate(period);
  const rows: AttentionRow[] = await prisma.analyticsEvent.findMany({
    where: { pieceId, eventType: "attention", ...(start ? { createdAt: { gte: start } } : {}) },
    select: { sessionId: true, metadata: true, createdAt: true },
    orderBy: { createdAt: "asc" },
    take: 20_000,
  });

  // Latest layout wins: it describes the piece as it reads today.
  let layout: string[] = [];
  let total = 0;
  for (const row of rows) {
    const m = (row.metadata ?? {}) as Record<string, unknown>;
    if (Array.isArray(m.layout)) {
      layout = m.layout as string[];
      total = Number(m.total) || layout.length;
    }
  }
  if (!total) total = Math.max(0, ...rows.map((r) => Number(((r.metadata ?? {}) as Record<string, unknown>).total) || 0));

  const sessionActive = new Map<string, number>();
  const sessionDepth = new Map<string, number>();
  const sessionFurthest = new Map<string, number>();
  const blockMs = new Array<number>(total).fill(0);
  let layoutChanged = false;

  for (const row of rows) {
    const m = (row.metadata ?? {}) as Record<string, unknown>;
    if ((Number(m.total) || 0) !== total) {
      layoutChanged = true; // the piece was edited; old beacons point at different paragraphs
      continue;
    }
    sessionActive.set(row.sessionId, (sessionActive.get(row.sessionId) ?? 0) + (Number(m.activeMs) || 0));
    sessionDepth.set(row.sessionId, Math.max(sessionDepth.get(row.sessionId) ?? 0, Number(m.depth) || 0));
    const blocks = (m.blocks ?? {}) as Record<string, number>;
    for (const [key, ms] of Object.entries(blocks)) {
      const index = Number(key);
      if (index >= 0 && index < total) {
        blockMs[index] += Number(ms) || 0;
        if ((Number(ms) || 0) >= 500) {
          sessionFurthest.set(row.sessionId, Math.max(sessionFurthest.get(row.sessionId) ?? -1, index));
        }
      }
    }
  }

  const readerIds = [...sessionActive.entries()].filter(([, ms]) => ms >= 3000).map(([id]) => id);
  const readers = readerIds.length;
  const secs = readerIds.map((id) => Math.round((sessionActive.get(id) ?? 0) / 1000));

  const reachCounts = new Array<number>(total).fill(0);
  for (const id of readerIds) {
    const furthest = sessionFurthest.get(id) ?? -1;
    for (let i = 0; i <= furthest && i < total; i++) reachCounts[i] += 1;
  }

  const avgSecs = blockMs.map((ms) => (readers ? ms / 1000 / readers : 0));
  const maxAvg = Math.max(0.0001, ...avgSecs);

  const blocks: AttentionBlock[] = avgSecs.map((avg, index) => ({
    index,
    text: layout[index] ?? `Block ${index + 1}`,
    avgSec: Math.round(avg * 10) / 10,
    reachPct: readers ? Math.round((reachCounts[index] / readers) * 100) : 0,
    heat: Math.round((avg / maxAvg) * 100) / 100,
  }));

  let biggestDropAt: PieceAttentionReport["biggestDropAt"] = null;
  for (let i = 1; i < blocks.length; i++) {
    const lost = blocks[i - 1].reachPct - blocks[i].reachPct;
    if (lost > 0 && (!biggestDropAt || lost > biggestDropAt.lostPct)) {
      biggestDropAt = { index: i, text: blocks[i].text, lostPct: lost };
    }
  }

  return {
    piece,
    readers,
    avgEngagedSec: readers ? Math.round(secs.reduce((a, b) => a + b, 0) / readers) : 0,
    medianEngagedSec: median(secs),
    readThroughRate: readers
      ? Math.round((readerIds.filter((id) => (sessionDepth.get(id) ?? 0) >= 90).length / readers) * 100)
      : 0,
    blocks,
    biggestDropAt,
    layoutChanged,
  };
}
