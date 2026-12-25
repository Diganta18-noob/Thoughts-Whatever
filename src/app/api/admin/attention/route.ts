import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import type { Period } from "@/lib/analytics";
import { attentionTotals, getAttentionOverview, getPieceAttention } from "@/lib/analytics/attention-report";

const PERIODS = new Set<Period>(["today", "yesterday", "7d", "30d", "90d", "all"]);

export async function GET(req: NextRequest) {
  const admin = await requirePermission("analytics", "read");
  if (!admin) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const requested = searchParams.get("period") as Period;
  const period: Period = PERIODS.has(requested) ? requested : "30d";
  const pieceId = searchParams.get("pieceId");

  try {
    if (pieceId) {
      const report = await getPieceAttention(pieceId, period);
      if (!report) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
      return NextResponse.json({ ok: true, period, report });
    }
    const pieces = await getAttentionOverview(period);
    return NextResponse.json({ ok: true, period, totals: attentionTotals(pieces), pieces });
  } catch (err) {
    console.error("[attention] report failed", err);
    return NextResponse.json({ ok: false, error: "report_failed" }, { status: 500 });
  }
}
