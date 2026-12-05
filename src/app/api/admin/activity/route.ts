import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getActivityPage } from "@/lib/admin/activity";

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || undefined;
  const entityType = searchParams.get("entityType") || undefined;
  const limit = Math.min(parseInt(searchParams.get("limit") || "30", 10), 100);
  const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);

  const { activities, pagination } = await getActivityPage({ type, entityType, page, limit });

  return NextResponse.json({
    ok: true,
    activities,
    pagination,
  });
}
