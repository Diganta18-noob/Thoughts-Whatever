import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { matchReelsToPieces } from "./match";
import type {
  EnrichedReel,
  InstagramLivePayload,
  InstagramReportPayload,
  MatchedPiece,
} from "./types";

export interface InstagramDashboardData {
  report: InstagramReportPayload | null;
  reportUpdatedAt: number | null;
  live: InstagramLivePayload | null;
  liveUpdatedAt: number | null;
  reels: EnrichedReel[];
  unmatchedReels: EnrichedReel[];
  matchedCount: number;
  outboundClicks: {
    instagramClicks: number;
    reelClicks: number;
  };
}

export async function getInstagramDashboardData(): Promise<InstagramDashboardData> {
  noStore();

  const [snapshots, pieces, outbound] = await Promise.all([
    prisma.instagramSnapshot.findMany({
      where: { kind: { in: ["report", "live"] } },
      select: { kind: true, sentAt: true, payload: true },
    }),
    prisma.piece.findMany({
      where: { reelUrl: { not: null } },
      select: {
        id: true,
        slug: true,
        titleBn: true,
        kind: true,
        reelUrl: true,
        series: { select: { id: true, slug: true, titleBn: true } },
      },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["eventType"],
      where: { eventType: { in: ["instagram_click", "reel_click"] } },
      _count: { _all: true },
    }),
  ]);

  const reportRow = snapshots.find((s) => s.kind === "report");
  const liveRow = snapshots.find((s) => s.kind === "live");

  const report = (reportRow?.payload as unknown as InstagramReportPayload) ?? null;
  const live = (liveRow?.payload as unknown as InstagramLivePayload) ?? null;

  const matched = report
    ? matchReelsToPieces(report.reels, pieces as MatchedPiece[])
    : { enriched: [], unmatched: [], matchedCount: 0 };

  let instagramClicks = 0;
  let reelClicks = 0;
  for (const row of outbound) {
    if (row.eventType === "instagram_click") instagramClicks = row._count._all;
    if (row.eventType === "reel_click") reelClicks = row._count._all;
  }

  return {
    report,
    reportUpdatedAt: reportRow?.sentAt ?? null,
    live,
    liveUpdatedAt: liveRow?.sentAt ?? null,
    reels: matched.enriched,
    unmatchedReels: matched.unmatched,
    matchedCount: matched.matchedCount,
    outboundClicks: { instagramClicks, reelClicks },
  };
}

export async function getInstagramLiveData(): Promise<InstagramLivePayload | null> {
  noStore();
  const row = await prisma.instagramSnapshot.findUnique({
    where: { kind: "live" },
    select: { payload: true },
  });
  return (row?.payload as unknown as InstagramLivePayload) ?? null;
}
