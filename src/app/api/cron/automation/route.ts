import { NextResponse } from "next/server";
import { runMasterPipeline, getLatestPipelineReport } from "@/lib/automation/pipeline";
import { writeLog } from "@/lib/automation/notifications/logger";
import { publishDuePieces } from "@/lib/scheduled-publication";

export const maxDuration = 300;
export const runtime = "nodejs";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const isRetryTrigger = searchParams.get("retry") === "true";
  const published = await publishDuePieces();

  // Check if today's 1:00 AM pipeline already ran successfully
  const lastReport = await getLatestPipelineReport();
  if (lastReport) {
    const localDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: process.env.AUTOMATION_TIMEZONE || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const reportDate = localDate.format(new Date(lastReport.timestamp));
    const todayDate = localDate.format(new Date());
    if (reportDate === todayDate && lastReport.overallStatus === "SUCCESS") {
      writeLog("automation", "INFO", `Cron trigger received (${isRetryTrigger ? "2:00 AM Retry" : "1:00 AM"}), but pipeline already succeeded today (${todayDate}). Skipping duplicate run.`);
      return NextResponse.json({ ok: true, message: "Pipeline already succeeded today. Duplicate run skipped.", skipped: true, published });
    }
  }

  writeLog("automation", "INFO", `Vercel / Serverless Cron Trigger received (${isRetryTrigger ? "2:00 AM Fallback Retry" : "1:00 AM Primary"}).`);

  try {
    const report = await runMasterPipeline();
    return NextResponse.json({ ok: true, report, published });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    writeLog("automation", "ERROR", `Cron pipeline failed: ${errorMsg}.`);
    return NextResponse.json({ ok: false, error: errorMsg }, { status: 500 });
  }
}

