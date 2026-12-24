import { prisma } from "@/lib/prisma";

export interface WebsiteSummary {
  id: string;
  name: string;
  domain: string;
  homepageUrl: string;
  niche: string;
  targetCountry: string;
  targetLanguage: string;
  gscConnected: boolean;
  gaConnected: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
  activeBacklinksCount: number;
  lostBacklinksCount: number;
  totalBacklinksCount: number;
  _count: {
    pages: number;
    keywords: number;
    backlinkOpportunities: number;
    competitors: number;
    campaigns: number;
    monitoredBacklinks: number;
    seoIssues: number;
    tasks: number;
  };
}

export async function getOrCreateDefaultWebsite(): Promise<WebsiteSummary> {
  let existing = await prisma.website.findFirst({
    where: { isDefault: true },
    include: {
      _count: {
        select: {
          pages: true,
          keywords: true,
          backlinkOpportunities: true,
          competitors: true,
          campaigns: true,
          monitoredBacklinks: true,
          seoIssues: true,
          tasks: true,
        },
      },
    },
  });

  if (!existing) {
    existing = await prisma.website.create({
      data: {
        name: "Thoughts Whatever",
        domain: "thoughtswhatever.in",
        homepageUrl: "https://www.thoughtswhatever.in",
        niche: "Literature, Culture, AI, Tech, Essays",
        targetCountry: "IN",
        targetLanguage: "en",
        isDefault: true,
        gscConnected: false,
        gaConnected: false,
      },
      include: {
        _count: {
          select: {
            pages: true,
            keywords: true,
            backlinkOpportunities: true,
            competitors: true,
            campaigns: true,
            monitoredBacklinks: true,
            seoIssues: true,
            tasks: true,
          },
        },
      },
    });
  }

  // Count active vs lost backlinks for accurate reconciliation
  const [activeCount, lostCount] = await Promise.all([
    prisma.monitoredBacklink.count({ where: { websiteId: existing.id, status: "ACTIVE" } }),
    prisma.monitoredBacklink.count({ where: { websiteId: existing.id, status: "LOST" } }),
  ]);

  return {
    ...existing,
    activeBacklinksCount: activeCount,
    lostBacklinksCount: lostCount,
    totalBacklinksCount: existing._count.monitoredBacklinks,
  };
}

export async function getWebsites(): Promise<WebsiteSummary[]> {
  // Ensure default exists
  await getOrCreateDefaultWebsite();

  const websites = await prisma.website.findMany({
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    include: {
      _count: {
        select: {
          pages: true,
          keywords: true,
          backlinkOpportunities: true,
          competitors: true,
          campaigns: true,
          monitoredBacklinks: true,
          seoIssues: true,
          tasks: true,
        },
      },
    },
  });

  // Calculate active and lost backlinks per website for complete data consistency
  const enrichedWebsites = await Promise.all(
    websites.map(async (w) => {
      const [activeCount, lostCount] = await Promise.all([
        prisma.monitoredBacklink.count({ where: { websiteId: w.id, status: "ACTIVE" } }),
        prisma.monitoredBacklink.count({ where: { websiteId: w.id, status: "LOST" } }),
      ]);
      return {
        ...w,
        activeBacklinksCount: activeCount,
        lostBacklinksCount: lostCount,
        totalBacklinksCount: w._count.monitoredBacklinks,
      };
    })
  );

  return enrichedWebsites;
}

export async function getWebsiteById(id: string) {
  return prisma.website.findUnique({
    where: { id },
    include: {
      integrations: true,
      _count: {
        select: {
          pages: true,
          keywords: true,
          backlinkOpportunities: true,
          competitors: true,
          campaigns: true,
          monitoredBacklinks: true,
          seoIssues: true,
          tasks: true,
        },
      },
    },
  });
}

export async function createWebsite(data: {
  name: string;
  domain: string;
  homepageUrl: string;
  niche: string;
  targetCountry?: string;
  targetLanguage?: string;
  isDefault?: boolean;
}) {
  const cleanDomain = data.domain
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  const website = await prisma.website.create({
    data: {
      name: data.name.trim(),
      domain: cleanDomain,
      homepageUrl: data.homepageUrl.trim(),
      niche: data.niche.trim(),
      targetCountry: data.targetCountry || "US",
      targetLanguage: data.targetLanguage || "en",
      isDefault: data.isDefault || false,
    },
  });

  return website;
}

export async function updateWebsite(
  id: string,
  data: {
    name?: string;
    domain?: string;
    homepageUrl?: string;
    niche?: string;
    targetCountry?: string;
    targetLanguage?: string;
    isDefault?: boolean;
    gscConnected?: boolean;
    gaConnected?: boolean;
  }
) {
  if (data.isDefault) {
    await prisma.website.updateMany({
      where: { isDefault: true, id: { not: id } },
      data: { isDefault: false },
    });
  }

  const cleanDomain = data.domain
    ? data.domain
        .replace(/^https?:\/\//, "")
        .replace(/\/+$/, "")
        .toLowerCase()
    : undefined;

  return prisma.website.update({
    where: { id },
    data: {
      ...data,
      ...(cleanDomain ? { domain: cleanDomain } : {}),
    },
  });
}

export async function deleteWebsite(id: string) {
  const website = await prisma.website.findUnique({ where: { id } });
  if (website?.isDefault) {
    throw new Error("Cannot delete the default website.");
  }
  return prisma.website.delete({ where: { id } });
}

export async function getWebsiteDashboardMetrics(websiteId: string) {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);

  // Parallel database queries strictly filtered by websiteId and actual database tables
  const [
    website,
    activeBacklinks,
    lostBacklinksCount,
    newBacklinks30d,
    allMonitoredCount,
    keywords,
    activeCampaigns,
    opportunities,
    recentBacklinks,
    lostBacklinksList,
    recentIssues,
    tasks,
    publishedPiecesCount,
    pieceViewsAggregate,
    analyticsViewsCount,
    analyticsEventsPast6Months,
  ] = await Promise.all([
    prisma.website.findUnique({ where: { id: websiteId } }),
    prisma.monitoredBacklink.findMany({
      where: { websiteId, status: "ACTIVE" },
      select: { referringDomain: true, domainAuthority: true, firstDetectedAt: true },
    }),
    prisma.monitoredBacklink.count({
      where: {
        websiteId,
        status: "LOST",
      },
    }),
    prisma.monitoredBacklink.count({
      where: {
        websiteId,
        status: "ACTIVE",
        firstDetectedAt: { gte: thirtyDaysAgo },
      },
    }),
    prisma.monitoredBacklink.count({
      where: { websiteId },
    }),
    prisma.keyword.findMany({
      where: { websiteId },
      select: { currentPosition: true, searchVolume: true },
    }),
    prisma.outreachCampaign.findMany({
      where: { websiteId, status: "ACTIVE" },
      include: {
        _count: { select: { prospects: true } },
      },
    }),
    prisma.backlinkOpportunity.findMany({
      where: { websiteId },
      select: { status: true, overallScore: true, aiRecommendation: true },
    }),
    prisma.monitoredBacklink.findMany({
      where: { websiteId, status: "ACTIVE" },
      orderBy: { firstDetectedAt: "desc" },
      take: 5,
    }),
    prisma.monitoredBacklink.findMany({
      where: { websiteId, status: "LOST" },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.technicalSEOIssue.findMany({
      where: { websiteId, status: "OPEN" },
      orderBy: { severity: "asc" },
      take: 5,
    }),
    prisma.sEOTask.findMany({
      where: { websiteId, status: { not: "COMPLETED" } },
      orderBy: { priority: "desc" },
      take: 5,
    }),
    prisma.piece.count({ where: { status: "PUBLISHED" } }),
    prisma.piece.aggregate({ _sum: { viewCount: true }, where: { status: "PUBLISHED" } }),
    prisma.analyticsEvent.count({ where: { eventType: "view" } }),
    prisma.$queryRaw<Array<{ month: Date; views: bigint }>>`
      SELECT DATE_TRUNC('month', "createdAt") AS month, COUNT(*)::bigint AS views
      FROM "AnalyticsEvent"
      WHERE "eventType" = 'view' AND "createdAt" >= ${sixMonthsAgo}
      GROUP BY 1
    `,
  ]);

  if (!website) {
    throw new Error(`Website with ID "${websiteId}" not found`);
  }

  // Calculate distinct referring domains strictly from active backlinks of this website
  const referringDomainsSet = new Set(activeBacklinks.map((b: { referringDomain: string }) => b.referringDomain));
  const totalReferringDomains = referringDomainsSet.size;
  const totalActiveBacklinks = activeBacklinks.length;

  // Calculate average keyword position strictly from tracked keywords
  const validPositions = keywords
    .map((k: { currentPosition: number | null }) => k.currentPosition)
    .filter((p: number | null): p is number => typeof p === "number" && p > 0);

  const avgKeywordPosition =
    validPositions.length > 0
      ? Number((validPositions.reduce((a: number, b: number) => a + b, 0) / validPositions.length).toFixed(1))
      : null;

  // Calculate verified database readership and pageviews
  // Recorded page views only. The piece-level viewCount counter also counts bots
  // and admin previews, so it is not used as "traffic" any more.
  void pieceViewsAggregate;
  const totalLiveViews = analyticsViewsCount;

  // Calculate real monthly growth trajectory from database timestamps
  const monthLabels: string[] = [];
  const monthKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthName = d.toLocaleString("default", { month: "short" });
    monthLabels.push(monthName);
    monthKeys.push(`${d.getFullYear()}-${d.getMonth()}`);
  }

  // Monthly page views straight from recorded events — no estimates or smoothing.
  const viewsByMonth = new Map(
    analyticsEventsPast6Months.map((row) => {
      const d = new Date(row.month);
      return [`${d.getUTCFullYear()}-${d.getUTCMonth()}`, Number(row.views)];
    }),
  );
  const trafficGrowth = monthLabels.map((month, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { month, traffic: viewsByMonth.get(`${d.getFullYear()}-${d.getMonth()}`) ?? 0 };
  });

  // Backlinks known at the end of each month, from firstDetectedAt only.
  const backlinkGrowth = totalActiveBacklinks > 0
    ? monthLabels.map((month, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i) + 1, 0);
        const known = activeBacklinks.filter((b) => new Date(b.firstDetectedAt) <= d);
        return {
          month,
          backlinks: known.length,
          referringDomains: new Set(known.map((b) => b.referringDomain)).size,
        };
      })
    : [];

  return {
    website,
    dataSources: {
      traffic: website.gaConnected
        ? "Google Analytics (Verified)"
        : website.gscConnected
        ? "Google Search Console (Verified)"
        : totalLiveViews > 0
        ? `Site page views, all sources (${totalLiveViews.toLocaleString()}) — connect Search Console for search traffic`
        : "No traffic recorded yet — connect Google Search Console",
      backlinks: totalActiveBacklinks > 0 ? "Backlinks you added manually" : "No backlinks tracked yet",
      keywords: "Database Rank Tracker",
      isLiveTrafficVerified: website.gaConnected || website.gscConnected,
    },
    stats: {
      totalActiveBacklinks,
      totalReferringDomains,
      totalMonitoredAllTime: allMonitoredCount,
      newBacklinks30d,
      lostBacklinks30d: lostBacklinksCount,
      totalKeywords: keywords.length,
      avgKeywordPosition,
      estimatedTraffic: totalLiveViews > 0 ? totalLiveViews : null,
      activeCampaignsCount: activeCampaigns.length,
      qualifiedOpportunitiesCount: opportunities.filter(
        (o: { status: string; aiRecommendation: string }) => o.status === "QUALIFIED" || o.aiRecommendation === "PURSUE"
      ).length,
      openIssuesCount: recentIssues.length,
      publishedPiecesCount,
      totalLiveViews,
    },
    charts: {
      hasData: totalActiveBacklinks > 0 || totalLiveViews > 0,
      trafficGrowth,
      backlinkGrowth,
    },
    tables: {
      recentBacklinks,
      lostBacklinksList,
      activeCampaigns,
      recentIssues,
      pendingTasks: tasks,
    },
  };
}
