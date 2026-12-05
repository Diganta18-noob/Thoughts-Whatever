import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type Period = "today" | "yesterday" | "7d" | "30d" | "90d" | "all";

export function getStartDate(period: Period = "30d"): Date | undefined {
  const now = new Date();
  if (period === "today") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (period === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return new Date(y.getFullYear(), y.getMonth(), y.getDate());
  }
  if (period === "7d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d;
  }
  if (period === "30d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    return d;
  }
  if (period === "90d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 90);
    return d;
  }
  return undefined;
}

function getPeriodFilter(period: Period) {
  const startDate = getStartDate(period);
  if (!startDate) return undefined;
  return period === "yesterday"
    ? { gte: startDate, lt: getStartDate("today") }
    : { gte: startDate };
}

const COUNTRY_NAMES: Record<string, string> = {
  IN: "India",
  BD: "Bangladesh",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  DE: "Germany",
  AU: "Australia",
  SG: "Singapore",
  AE: "United Arab Emirates",
  MY: "Malaysia",
  FR: "France",
  JP: "Japan",
};

export async function getOverviewStats(period: Period = "30d") {
  const dateFilter = getPeriodFilter(period);

  const [totalViews, uniqueVisitorsResult, totalArticles, totalSubscribers, totalReelClicks, referenceOpens, scrollEvents, piecesWithReadingTime] = await Promise.all([
    prisma.analyticsEvent.count({
      where: { eventType: "view", ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
    prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT "sessionId") AS count
      FROM "AnalyticsEvent"
      WHERE "eventType" = 'view'
      ${dateFilter ? Prisma.sql`AND "createdAt" >= ${dateFilter.gte}` : Prisma.empty}
      ${dateFilter?.lt ? Prisma.sql`AND "createdAt" < ${dateFilter.lt}` : Prisma.empty}
    `,
    prisma.piece.count({ where: { status: "PUBLISHED" } }),
    prisma.subscriber.count({ where: { unsubscribedAt: null, confirmed: true } }),
    prisma.analyticsEvent.count({
      where: {
        eventType: { in: ["instagram_click", "reel_click"] },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
    }),
    prisma.analyticsEvent.count({ where: { eventType: "reference_open", ...(dateFilter ? { createdAt: dateFilter } : {}) } }),
    prisma.analyticsEvent.groupBy({
      by: ["eventType"],
      where: {
        eventType: { in: ["scroll_25", "scroll_50", "scroll_75", "scroll_100"] },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _count: { _all: true },
    }),
    prisma.piece.findMany({
      where: { status: "PUBLISHED" },
      select: { readingMinutes: true },
    }),
  ]);

  const uniqueVisitors = Number(uniqueVisitorsResult[0]?.count ?? 0);
  const scrollMap = new Map(scrollEvents.map((s) => [s.eventType, s._count._all]));

  const completedReads = scrollMap.get("scroll_100") || 0;
  const startedReads = scrollMap.get("scroll_25") || 0;
  const viewsCount = Math.max(0, totalViews);

  const completionRate = viewsCount > 0 ? Math.min(100, Math.round((completedReads / viewsCount) * 100)) : 0;
  const bounceRate = viewsCount > 0 ? Math.max(0, Math.min(100, Math.round(((viewsCount - startedReads) / viewsCount) * 100))) : 0;

  // Average reading minutes across published catalog
  const avgReadingMinutes = piecesWithReadingTime.length > 0
    ? Math.round((piecesWithReadingTime.reduce((sum, p) => sum + (p.readingMinutes || 3), 0) / piecesWithReadingTime.length) * 10) / 10
    : 4.0;

  return {
    totalViews,
    uniqueVisitors,
    returningVisitors: Math.max(0, totalViews - uniqueVisitors),
    totalArticles,
    totalSubscribers,
    totalReelClicks,
    referenceOpens,
    completionRate,
    avgReadingMinutes,
    bounceRate,
  };
}

export async function getDailyTrend(days: number = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const rows = await prisma.$queryRaw<Array<{
    day: Date;
    views: bigint;
    visitors: bigint;
  }>>`
    SELECT
      DATE_TRUNC('day', "createdAt") as day,
      COUNT(*)::bigint as views,
      COUNT(DISTINCT "sessionId")::bigint as visitors
    FROM "AnalyticsEvent"
    WHERE "eventType" = 'view'
      AND "createdAt" >= ${startDate}
    GROUP BY DATE_TRUNC('day', "createdAt")
    ORDER BY day ASC
  `;

  const dailyMap: Record<string, { date: string; views: number; visitors: number }> = {};

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    dailyMap[key] = { date: key, views: 0, visitors: 0 };
  }

  for (const row of rows) {
    const key = new Date(row.day).toISOString().split("T")[0];
    if (dailyMap[key]) {
      dailyMap[key].views = Number(row.views);
      dailyMap[key].visitors = Number(row.visitors);
    } else {
      dailyMap[key] = {
        date: key,
        views: Number(row.views),
        visitors: Number(row.visitors),
      };
    }
  }

  return Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getTopArticles(limit: number = 10, period: Period = "30d") {
  const dateFilter = getPeriodFilter(period);

  const viewsByPiece = await prisma.analyticsEvent.groupBy({
    by: ["pieceId"],
    where: {
      eventType: "view",
      pieceId: { not: null },
      ...(dateFilter ? { createdAt: dateFilter } : {}),
    },
    _count: { _all: true },
    orderBy: { _count: { pieceId: "desc" } },
    take: limit,
  });

  const pieceIds = viewsByPiece.map((v) => v.pieceId!).filter(Boolean);

  const [pieces, reelClicks] = await Promise.all([
    prisma.piece.findMany({
      where: { id: { in: pieceIds } },
      select: {
        id: true,
        slug: true,
        titleBn: true,
        kind: true,
        publishedAt: true,
        readingMinutes: true,
      },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["pieceId"],
      where: {
        pieceId: { in: pieceIds },
        eventType: { in: ["instagram_click", "reel_click"] },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _count: { _all: true },
    }),
  ]);

  const clicksMap = new Map(reelClicks.map((c) => [c.pieceId, c._count._all]));
  const viewsMap = new Map(viewsByPiece.map((v) => [v.pieceId, v._count._all]));

  return pieces
    .map((p) => ({
      ...p,
      views: viewsMap.get(p.id) || 0,
      clicks: clicksMap.get(p.id) || 0,
    }))
    .sort((a, b) => b.views - a.views);
}

export async function getSeriesAnalytics() {
  const seriesList = await prisma.series.findMany({
    include: {
      pieces: {
        where: { status: "PUBLISHED" },
        select: { id: true, titleBn: true, seriesOrder: true },
        orderBy: { seriesOrder: "asc" },
      },
    },
  });

  const pieceIds = seriesList.flatMap((s) => s.pieces.map((p) => p.id));

  const views = await prisma.analyticsEvent.groupBy({
    by: ["pieceId", "sessionId"],
    where: {
      pieceId: { in: pieceIds },
      eventType: "view",
    },
    _count: { _all: true },
  });

  const sessionsByPiece = new Map<string, Map<string, number>>();
  for (const { pieceId, sessionId, _count } of views) {
    if (!pieceId) continue;
    const sessions = sessionsByPiece.get(pieceId) ?? new Map<string, number>();
    sessions.set(sessionId, _count._all);
    sessionsByPiece.set(pieceId, sessions);
  }

  return seriesList.map((s) => {
    const episodeStats = s.pieces.map((p) => ({
      id: p.id,
      titleBn: p.titleBn,
      order: p.seriesOrder,
      views: Array.from(sessionsByPiece.get(p.id)?.values() ?? []).reduce((sum, count) => sum + count, 0),
    }));
    const totalViews = episodeStats.reduce((sum, e) => sum + e.views, 0);
    const avgViews = episodeStats.length ? Math.round(totalViews / episodeStats.length) : 0;
    const firstEpisode = s.pieces[0];
    const starters = sessionsByPiece.get(firstEpisode?.id);
    const remainingEpisodes = s.pieces.slice(1);
    const completed = Array.from(starters?.keys() ?? []).filter((sessionId) =>
      remainingEpisodes.every((episode) => sessionsByPiece.get(episode.id)?.has(sessionId)),
    ).length;
    const completionRate = starters?.size ? Math.round((completed / starters.size) * 100) : 0;

    return {
      id: s.id,
      slug: s.slug,
      titleBn: s.titleBn,
      totalEpisodes: s.pieces.length,
      totalViews,
      avgViews,
      completionRate,
      episodes: episodeStats,
    };
  });
}

export async function getReadingEngagementMetrics(period: Period = "30d") {
  const dateFilter = getPeriodFilter(period);
  const where = (eventType: string) => ({ eventType, ...(dateFilter ? { createdAt: dateFilter } : {}) });

  const [totalViews, scroll25, scroll50, scroll75, scroll100, viewsByPiece, completesByPiece, attention] = await Promise.all([
    prisma.analyticsEvent.count({ where: where("view") }),
    prisma.analyticsEvent.count({ where: where("scroll_25") }),
    prisma.analyticsEvent.count({ where: where("scroll_50") }),
    prisma.analyticsEvent.count({ where: where("scroll_75") }),
    prisma.analyticsEvent.count({ where: where("scroll_100") }),
    prisma.analyticsEvent.groupBy({
      by: ["pieceId"],
      where: { ...where("view"), pieceId: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { pieceId: "desc" } },
      take: 8,
    }),
    prisma.analyticsEvent.groupBy({
      by: ["pieceId"],
      where: { ...where("scroll_100"), pieceId: { not: null } },
      _count: { _all: true },
    }),
    import("@/lib/analytics/attention-report").then((m) => m.getAttentionOverview(period).then(m.attentionTotals)),
  ]);

  const pct = (n: number) => (totalViews > 0 ? Math.min(100, Math.round((n / totalViews) * 100)) : 0);
  const completes = new Map(completesByPiece.map((c) => [c.pieceId, c._count._all]));
  const pieces = await prisma.piece.findMany({
    where: { id: { in: viewsByPiece.map((v) => v.pieceId!).filter(Boolean) } },
    select: { id: true, slug: true, titleBn: true, readingMinutes: true },
  });
  const pieceById = new Map(pieces.map((p) => [p.id, p]));

  return {
    totalViews,
    // Measured active reading time (attention beacons); null until data exists.
    averageReadingTimeSec: attention.readers > 0 ? attention.avgEngagedSec : null,
    attentionReaders: attention.readers,
    depthFunnel: [
      { label: "Opened the piece", count: totalViews, pct: totalViews > 0 ? 100 : 0 },
      { label: "Reached 25%", count: scroll25, pct: pct(scroll25) },
      { label: "Reached 50%", count: scroll50, pct: pct(scroll50) },
      { label: "Reached 75%", count: scroll75, pct: pct(scroll75) },
      { label: "Reached the end", count: scroll100, pct: pct(scroll100) },
    ],
    topEngagedPieces: viewsByPiece
      .map((v) => {
        const p = pieceById.get(v.pieceId!);
        if (!p) return null;
        const views = v._count._all;
        return {
          id: p.id,
          titleBn: p.titleBn,
          slug: p.slug,
          views,
          avgMinutes: p.readingMinutes || 1,
          estimatedCompletionRate: views ? Math.min(100, Math.round(((completes.get(p.id) ?? 0) / views) * 100)) : 0,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null),
  };
}

export async function getGeographicMetrics(period: Period = "30d") {
  const startDate = getStartDate(period);
  const since = startDate ? Prisma.sql`AND "createdAt" >= ${startDate}` : Prisma.empty;

  try {
    // Visitors = distinct sessions that opened a page. Missing geo stays "Unknown";
    // it used to default to India / West Bengal / Kolkata, which inflated those.
    const [countryRows, regionRows] = await Promise.all([
      prisma.$queryRaw<Array<{ country: string | null; count: bigint }>>`
        SELECT "metadata"->>'country' AS country, COUNT(DISTINCT "sessionId")::bigint AS count
        FROM "AnalyticsEvent"
        WHERE "eventType" = 'view' ${since}
        GROUP BY 1 ORDER BY count DESC LIMIT 10
      `,
      prisma.$queryRaw<Array<{ region: string | null; city: string | null; count: bigint }>>`
        SELECT "metadata"->>'region' AS region, "metadata"->>'city' AS city, COUNT(DISTINCT "sessionId")::bigint AS count
        FROM "AnalyticsEvent"
        WHERE "eventType" = 'view' ${since}
        GROUP BY 1, 2 ORDER BY count DESC LIMIT 8
      `,
    ]);

    const decode = (v: string | null) => {
      if (!v) return null;
      try { return decodeURIComponent(v); } catch { return v; }
    };

    const totalGeoVisitors = countryRows.reduce((sum, r) => sum + Number(r.count), 0);
    const totalCount = Math.max(1, totalGeoVisitors);

    const countries = countryRows.map((r) => {
      const code = (r.country || "").toUpperCase();
      const count = Number(r.count);
      return {
        country: code ? COUNTRY_NAMES[code] || code : "Unknown",
        code: code || "??",
        visitors: count,
        pct: Math.round((count / totalCount) * 100),
      };
    });

    const regions = regionRows.map((r) => {
      const count = Number(r.count);
      const city = decode(r.city);
      const region = decode(r.region);
      return {
        name: city ? `${city}${region ? `, ${region}` : ""}` : region || "Unknown",
        visitors: count,
        pct: Math.round((count / totalCount) * 100),
      };
    });

    return { totalGeoVisitors, countries, regions };
  } catch (err) {
    console.error("[GeographicMetrics] Query error:", err);
    return { totalGeoVisitors: 0, countries: [], regions: [] };
  }
}

export async function getTrafficSources(period: Period = "30d") {
  const startDate = getStartDate(period);

  try {
    const rows = startDate
      ? await prisma.$queryRaw<Array<{ referrer: string | null; count: bigint }>>`
          SELECT
            "referrer",
            COUNT(*)::bigint as count
          FROM "AnalyticsEvent"
          WHERE "eventType" = 'view'
            AND "createdAt" >= ${startDate}
          GROUP BY "referrer"
          ORDER BY count DESC
        `
      : await prisma.$queryRaw<Array<{ referrer: string | null; count: bigint }>>`
          SELECT
            "referrer",
            COUNT(*)::bigint as count
          FROM "AnalyticsEvent"
          WHERE "eventType" = 'view'
          GROUP BY "referrer"
          ORDER BY count DESC
        `;

    let directCount = 0;
    let searchCount = 0;
    let instagramCount = 0;
    let emailCount = 0;
    let otherCount = 0;

    for (const r of rows) {
      const count = Number(r.count);
      const ref = (r.referrer || "").toLowerCase();

      if (!ref || ref.includes("localhost") || ref.includes("thoughtswhatever.in") || ref.includes("thoughts-whatever") || ref.includes("thoughts.whatever")) {
        directCount += count;
      } else if (ref.includes("google") || ref.includes("bing") || ref.includes("duckduckgo") || ref.includes("search")) {
        searchCount += count;
      } else if (ref.includes("instagram") || ref.includes("facebook") || ref.includes("fb.") || ref.includes("whatsapp") || ref.includes("twitter") || ref.includes("x.com") || ref.includes("t.co") || ref.includes("threads")) {
        instagramCount += count;
      } else if (ref.includes("mail") || ref.includes("email") || ref.includes("newsletter") || ref.includes("substack")) {
        emailCount += count;
      } else {
        otherCount += count;
      }
    }

    const total = Math.max(1, directCount + searchCount + instagramCount + emailCount + otherCount);

    return [
      { source: "Direct / Internal", count: directCount, pct: Math.round((directCount / total) * 100) },
      { source: "Organic Search (Google)", count: searchCount, pct: Math.round((searchCount / total) * 100) },
      { source: "Social (Instagram, Reels)", count: instagramCount, pct: Math.round((instagramCount / total) * 100) },
      { source: "Newsletter Email Link", count: emailCount, pct: Math.round((emailCount / total) * 100) },
      { source: "Other External Referrers", count: otherCount, pct: Math.round((otherCount / total) * 100) },
    ].filter((s) => s.count > 0 || s.source === "Direct / Internal");
  } catch (err) {
    console.error("[TrafficSources] Query error:", err);
    return [
      { source: "Direct / Internal", count: 0, pct: 100 },
    ];
  }
}
