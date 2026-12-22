import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await requirePermission("analytics", "read"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const asOf = new Date();
  const since = new Date(asOf.getTime() - 300_000);
  const [counts, articles, latest] = await Promise.all([
    prisma.$queryRaw<{ sessions: bigint; views: bigint; clicks: bigint; opens: bigint }[]>`
      SELECT COUNT(DISTINCT "sessionId") AS sessions,
        COUNT(*) FILTER (WHERE "eventType" = 'view') AS views,
        COUNT(*) FILTER (WHERE "eventType" IN ('instagram_click','reel_click')) AS clicks,
        COUNT(*) FILTER (WHERE "eventType" = 'reference_open') AS opens
      FROM "AnalyticsEvent" WHERE "createdAt" >= ${since} AND "createdAt" < ${asOf}`,
    prisma.$queryRaw<{ id: string; title: string; views: bigint }[]>`
      SELECT p.id, p."titleBn" AS title, COUNT(*) AS views
      FROM "AnalyticsEvent" e JOIN "Piece" p ON p.id = e."pieceId"
      WHERE e."eventType" = 'view' AND e."createdAt" >= ${since} AND e."createdAt" < ${asOf}
      GROUP BY p.id, p."titleBn" ORDER BY views DESC, p.id LIMIT 5`,
    prisma.analyticsEvent.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const row = counts[0];
  return NextResponse.json({
    asOf, latest: latest?.createdAt ?? null,
    sessions: Number(row.sessions), views: Number(row.views),
    clicks: Number(row.clicks), opens: Number(row.opens),
    articles: articles.map(article => ({ ...article, views: Number(article.views) })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
