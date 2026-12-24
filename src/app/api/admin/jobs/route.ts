import { NextResponse } from "next/server";
import { requireAdmin, requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getJobsWithRuns } from "@/lib/admin/jobs";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const jobs = await getJobsWithRuns();
  return NextResponse.json({ ok: true, jobs });
}

export async function POST(request: Request) {
  const admin = await requirePermission("jobs", "update");
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Your account does not have permission to do this." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { action, jobId, name, description, schedule, enabled } = body;

    if (action === "create") {
      if (!name || !schedule) {
        return NextResponse.json({ ok: false, error: "Name and schedule are required" }, { status: 400 });
      }
      const newJob = await prisma.scheduledJob.create({
        data: {
          name,
          description,
          schedule,
          enabled: enabled !== false,
        },
      });
      return NextResponse.json({ ok: true, job: newJob });
    }

    if (action === "toggle") {
      if (!jobId) {
        return NextResponse.json({ ok: false, error: "Missing jobId" }, { status: 400 });
      }
      const existing = await prisma.scheduledJob.findUnique({ where: { id: jobId } });
      if (!existing) {
        return NextResponse.json({ ok: false, error: "Job not found" }, { status: 404 });
      }
      const updated = await prisma.scheduledJob.update({
        where: { id: jobId },
        data: {
          enabled: !existing.enabled,
          status: !existing.enabled ? "IDLE" : "PAUSED",
        },
      });
      return NextResponse.json({ ok: true, job: updated });
    }

    return NextResponse.json({ ok: false, error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
