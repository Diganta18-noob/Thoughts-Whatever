import { getOverviewStats, getSeriesAnalytics, getTopArticles } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    analyticsEvent: { count: jest.fn(), groupBy: jest.fn() },
    piece: { count: jest.fn(), findMany: jest.fn() },
    series: { findMany: jest.fn() },
    subscriber: { count: jest.fn() },
    $queryRaw: jest.fn(),
  },
}));

beforeEach(() => jest.resetAllMocks());

test("series completion counts sessions that saw every episode, including the first", async () => {
  (prisma.series.findMany as jest.Mock).mockResolvedValue([
    {
      id: "s", slug: "series", titleBn: "Series",
      pieces: ["a", "b", "c"].map((id, index) => ({ id, titleBn: id, seriesOrder: index + 1 })),
    },
  ]);
  const groupBy = prisma.analyticsEvent.groupBy as jest.Mock;
  groupBy.mockResolvedValue([
    { pieceId: "a", sessionId: "complete", _count: { _all: 1 } },
    { pieceId: "b", sessionId: "complete", _count: { _all: 1 } },
    { pieceId: "c", sessionId: "complete", _count: { _all: 1 } },
    { pieceId: "a", sessionId: "skipped", _count: { _all: 1 } },
    { pieceId: "c", sessionId: "skipped", _count: { _all: 6 } },
    { pieceId: "c", sessionId: "finale-only", _count: { _all: 5 } },
  ]);

  const [series] = await getSeriesAnalytics();
  expect(series.completionRate).toBe(50);
  expect(series.totalViews).toBe(15);
  expect(groupBy).toHaveBeenCalledWith(expect.objectContaining({ by: ["pieceId", "sessionId"] }));
});

test("overview and top piece views use the same event and yesterday window", async () => {
  const count = jest.mocked(prisma.analyticsEvent.count);
  count.mockResolvedValue(4);
  jest.mocked(prisma.$queryRaw).mockResolvedValue([{ count: BigInt(2) }]);
  jest.mocked(prisma.piece.findMany).mockResolvedValue([]);
  const groupBy = prisma.analyticsEvent.groupBy as jest.Mock;
  groupBy.mockResolvedValue([]);

  const overview = await getOverviewStats("yesterday");
  await getTopArticles(10, "yesterday");

  const overviewViews = count.mock.calls[0][0]?.where;
  const pieceViews = groupBy.mock.calls[1][0].where;
  expect(overview.totalViews).toBe(4);
  expect(overview.uniqueVisitors).toBe(2);
  expect(overviewViews).toEqual({ eventType: "view", createdAt: pieceViews.createdAt });
  expect(overviewViews?.createdAt).toEqual({ gte: expect.any(Date), lt: expect.any(Date) });
});

test("daily trend includes exactly the selected UTC calendar days", async () => {
  const { getDailyTrend } = await import("@/lib/analytics");
  jest.useFakeTimers().setSystemTime(new Date("2026-12-12T03:00:00Z"));
  try {
    jest.mocked(prisma.$queryRaw).mockResolvedValue([]);
    expect(await getDailyTrend("yesterday")).toEqual([{ date: "2026-12-11", views: 0, visitors: 0 }]);
    expect(await getDailyTrend("today")).toEqual([{ date: "2026-12-12", views: 0, visitors: 0 }]);
    expect(await getDailyTrend("7d")).toHaveLength(7);
  } finally {
    jest.useRealTimers();
  }
});
