import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import {
  getOverviewStats,
  getDailyTrend,
  getTopArticles,
  getSeriesAnalytics,
  getTrafficSources,
  Period,
} from "@/lib/analytics";

export async function GET(req: NextRequest) {
  const admin = await requirePermission("analytics", "read");
  if (!admin) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const period = (searchParams.get("period") as Period) || "30d";
  if (!["today", "yesterday", "7d", "30d", "90d", "all"].includes(period)) {
    return NextResponse.json({ ok: false, error: "Invalid period" }, { status: 400 });
  }
  const format = searchParams.get("format");

  try {
    if (format === "csv") {
      const dailyTrend = await getDailyTrend(period);
      let csv = "Date (UTC),Page Views,Sessions\n";
      for (const row of dailyTrend) {
        csv += `${row.date},${row.views},${row.visitors}\n`;
      }
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="analytics-${period}.csv"`,
        },
      });
    }

    const [overview, dailyTrend, topArticles, seriesStats, sources] = await Promise.all([
      getOverviewStats(period),
      getDailyTrend(period),
      getTopArticles(10, period),
      getSeriesAnalytics(period),
      getTrafficSources(period),
    ]);

    return NextResponse.json({
      ok: true,
      period,
      overview,
      dailyTrend,
      topArticles,
      seriesStats,
      sources,
    });
  } catch (err: any) {
    console.error("[AnalyticsAPI] Error querying analytics:", err);
    return NextResponse.json({ ok: false, error: "Analytics unavailable" }, { status: 500 });
  }
}
