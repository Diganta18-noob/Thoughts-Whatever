import { NextResponse } from "next/server";
import { createNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { createBackup } from "@/lib/system/backup/orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    const { backupId, status, r2Path, errors, manifest } = await createBackup("database", undefined, {
      includeAuth: false,
    });
    if (status !== "SUCCESS" || !r2Path) throw new Error(errors?.join(" ") || "The backup was not uploaded.");

    await prisma.scheduledJob.updateMany({
      where: { name: "Nightly Backup & Sync" },
      data: { lastRunAt: new Date(), lastStatus: "SUCCESS", lastDurationMs: Date.now() - startedAt },
    });
    return NextResponse.json({ ok: true, backupId, rows: manifest.databaseStats?.totalRows });
  } catch (error) {
    console.error("[Backup] Nightly backup failed:", error);
    await createNotification({
      type: "job_failure",
      severity: "critical",
      title: "Nightly backup failed",
      message: "Last night's content backup did not finish. Older backups are still kept.",
      actionUrl: "/admin/system",
    });
    return NextResponse.json({ ok: false, error: "Backup failed" }, { status: 500 });
  }
}
