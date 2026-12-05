import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";
import { getGoalsWithProgress } from "@/lib/admin/goals";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const calculatedGoals = await getGoalsWithProgress();
    return NextResponse.json({ ok: true, goals: calculatedGoals });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await requirePermission("analytics", "manage");
  if (!admin) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { title, metricKey, targetValue, unit, period, startDate, endDate, owner } = body;

    if (!title || !targetValue) {
      return NextResponse.json({ ok: false, error: "title_and_target_required" }, { status: 400 });
    }

    const goal = await prisma.goal.create({
      data: {
        title,
        metricKey: metricKey || "pageviews",
        targetValue: parseFloat(targetValue),
        unit: unit || "count",
        period: period || "cumulative",
        startDate: startDate ? new Date(startDate) : new Date(2026, 0, 1),
        endDate: endDate ? new Date(endDate) : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        owner: owner || "Editorial Team",
      },
    });

    await logAuditEvent({
      action: "goal.created",
      entityType: "Goal",
      entityId: goal.id,
      summary: `Created editorial goal "${title}" with target ${targetValue}`,
      adminId: admin.id,
      adminEmail: admin.email,
    });

    return NextResponse.json({ ok: true, goal });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await requirePermission("analytics", "manage");
  if (!admin) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ ok: false, error: "id_required" }, { status: 400 });
    }

    await prisma.goal.delete({ where: { id } });
    return NextResponse.json({ ok: true, message: "Goal deleted" });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
