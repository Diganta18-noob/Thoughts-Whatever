import { prisma } from "@/lib/prisma";

/**
 * Editorial goals with live progress. Shared by the API route and the server-
 * rendered Goals page, so opening the page costs one server round trip
 * instead of two (page render, then a separate API call), which halves the
 * delay when the function starts cold.
 */
export async function getGoalsWithProgress() {
  let activeGoals = await prisma.goal.findMany({ orderBy: { createdAt: "desc" } });

  // Seed realistic initial goals if none exist or if existing goals were empty templates
  if (activeGoals.length === 0) {
    const now = new Date();
    const endOfYear = new Date(now.getFullYear(), 11, 31, 23, 59, 59);

    await prisma.goal.createMany({
      data: [
        {
          title: "Total Published Catalog Goal",
          metricKey: "articles_published",
          targetValue: 30,
          currentValue: 0,
          unit: "count",
          period: "cumulative",
          startDate: new Date(2026, 0, 1),
          endDate: endOfYear,
          owner: "Lead Editor",
          status: "ON_TRACK",
        },
        {
          title: "Audience Readership Milestone",
          metricKey: "pageviews",
          targetValue: 1000,
          currentValue: 0,
          unit: "count",
          period: "cumulative",
          startDate: new Date(2026, 0, 1),
          endDate: endOfYear,
          owner: "Editorial Team",
          status: "ON_TRACK",
        },
        {
          title: "Newsletter Subscriber Growth",
          metricKey: "subscribers",
          targetValue: 100,
          currentValue: 0,
          unit: "count",
          period: "cumulative",
          startDate: new Date(2026, 0, 1),
          endDate: endOfYear,
          owner: "Growth Team",
          status: "BEHIND",
        },
      ],
    });

    activeGoals = await prisma.goal.findMany({ orderBy: { createdAt: "desc" } });
  }

  // Calculate actual real numbers from PostgreSQL
  const calculatedGoals = await Promise.all(
    activeGoals.map(async (g) => {
      let current = 0;
      const isCumulative = g.period === "cumulative" || g.period === "all" || !g.startDate;

      if (g.metricKey === "pageviews") {
        current = await prisma.analyticsEvent.count({
          where: {
            eventType: "view",
            ...(!isCumulative && g.startDate ? { createdAt: { gte: g.startDate, lte: g.endDate } } : {}),
          },
        });
      } else if (g.metricKey === "articles_published") {
        current = await prisma.piece.count({
          where: {
            status: "PUBLISHED",
            ...(!isCumulative && g.startDate ? { publishedAt: { gte: g.startDate, lte: g.endDate } } : {}),
          },
        });
      } else if (g.metricKey === "subscribers") {
        current = await prisma.subscriber.count({
          where: {
            unsubscribedAt: null,
            confirmed: true,
            ...(!isCumulative && g.startDate ? { createdAt: { gte: g.startDate, lte: g.endDate } } : {}),
          },
        });
      } else {
        current = g.currentValue;
      }

      const progressPct = Math.min(100, Math.round((current / (g.targetValue || 1)) * 100));
      let status = "ON_TRACK";
      if (progressPct < 30) status = "BEHIND";
      else if (progressPct < 75) status = "AT_RISK";

      return {
        ...g,
        currentValue: current,
        progressPct,
        status,
      };
    })
  );

  return calculatedGoals;
}
