/** @jest-environment node */
jest.mock("@/lib/prisma", () => ({
  prisma: {
    piece: { findUnique: jest.fn(), findMany: jest.fn() },
    $queryRaw: jest.fn(),
  },
}));

import { prisma } from "@/lib/prisma";
import { attentionTotals, getAttentionOverview, getPieceAttention } from "@/lib/analytics/attention-report";

type Beacon = { sessionId: string; metadata: Record<string, any>; createdAt: Date };

/** Answers the report's two queries: recent layouts (one per session, newest first), then beacons in batches. */
function mockBeacons(beacons: Beacon[]) {
  const newestFirst = [...beacons].reverse();
  const sizes: number[] = [];
  (prisma.$queryRaw as jest.Mock).mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const sql = strings.join("?");
    if (sql.includes("DISTINCT ON")) {
      const seen = new Set<string>();
      return newestFirst
        .filter((b) => b.metadata.layout && !seen.has(b.sessionId) && seen.add(b.sessionId))
        .slice(0, 9)
        .map((b) => ({ total: b.metadata.total, layout: b.metadata.layout }));
    }
    expect(sql).toContain("- 'layout'");
    const [limit, offset] = values.slice(-2) as number[];
    const batch = newestFirst.slice(offset, offset + limit);
    sizes.push(batch.length);
    return batch.map(({ sessionId, metadata: { layout: _layout, ...metadata } }) => ({ sessionId, metadata }));
  });
  return sizes;
}

const ev = (sessionId: string, metadata: Record<string, unknown>) => ({ sessionId, metadata, createdAt: new Date() });

describe("getPieceAttention", () => {
  beforeEach(() => {
    (prisma.piece.findUnique as jest.Mock).mockResolvedValue({ id: "p1", titleBn: "কমলাকান্ত", slug: "k", kind: "DOCUMENTARY" });
  });

  it("averages time per block, tracks reach and finds the biggest drop", async () => {
    mockBeacons([
      ev("a", { activeMs: 20000, depth: 100, total: 3, layout: ["এক", "দুই", "তিন"], blocks: { "0": 6000, "1": 8000, "2": 6000 } }),
      ev("b", { activeMs: 6000, depth: 30, total: 3, blocks: { "0": 6000 } }),
      ev("bounce", { activeMs: 1000, depth: 5, total: 3, blocks: { "0": 1000 } }),
    ]);
    const r = (await getPieceAttention("p1", "30d"))!;
    expect(r.readers).toBe(2);
    expect(r.avgEngagedSec).toBe(13);
    expect(r.readThroughRate).toBe(50);
    expect(r.blocks.map((b) => b.reachPct)).toEqual([100, 50, 50]);
    expect(r.blocks[0].text).toBe("এক");
    expect(r.biggestDropAt).toEqual({ index: 1, text: "দুই", lostPct: 50 });
    expect(r.blocks.every((b) => b.heat >= 0 && b.heat <= 1)).toBe(true);
  });

  it("ignores beacons from before the piece was edited", async () => {
    mockBeacons([
      ev("old", { activeMs: 50000, depth: 100, total: 5, blocks: { "4": 50000 } }),
      ev("new", { activeMs: 9000, depth: 100, total: 2, layout: ["a", "b"], blocks: { "0": 4000, "1": 5000 } }),
    ]);
    const r = (await getPieceAttention("p1", "30d"))!;
    expect(r.layoutChanged).toBe(true);
    expect(r.readers).toBe(1);
    expect(r.blocks).toHaveLength(2);
  });

  it("keeps real readers when one forged beacon claims another layout", async () => {
    const real = { activeMs: 9000, depth: 100, total: 2, layout: ["a", "b"], blocks: { "0": 4000, "1": 5000 } };
    mockBeacons([
      ev("a", real),
      ev("b", real),
      ev("forged", { activeMs: 9000, depth: 100, total: 1, layout: ["fake text"], blocks: { "0": 9000 } }),
    ]);
    const r = (await getPieceAttention("p1", "30d"))!;
    expect(r.readers).toBe(2);
    expect(r.blocks.map((b) => b.text)).toEqual(["a", "b"]);
  });

  it("reads long histories in small batches", async () => {
    const sizes = mockBeacons(
      Array.from({ length: 2500 }, (_, i) => ev(`s${i}`, { activeMs: 5000, depth: 100, total: 1, layout: ["a"], blocks: { "0": 5000 } })),
    );
    expect((await getPieceAttention("p1", "30d"))!.readers).toBe(2500);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1000);
  });
});

describe("getAttentionOverview", () => {
  it("summarises engaged time per piece and drops bounces", async () => {
    (prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { pieceId: "p1", sessionId: "a", active: BigInt(60000), depth: 95 },
      { pieceId: "p1", sessionId: "b", active: BigInt(20000), depth: 40 },
      { pieceId: "p1", sessionId: "c", active: BigInt(1000), depth: 3 },
    ]);
    (prisma.piece.findMany as jest.Mock).mockResolvedValue([{ id: "p1", titleBn: "ক", slug: "k", kind: "DOCUMENTARY" }]);
    const rows = await getAttentionOverview("30d");
    expect(rows).toEqual([expect.objectContaining({ readers: 2, avgEngagedSec: 40, readThroughRate: 50, avgDepth: 68 })]);
    expect(attentionTotals(rows)).toEqual({ readers: 2, avgEngagedSec: 40, readThroughRate: 50, avgDepth: 68 });
  });
});
