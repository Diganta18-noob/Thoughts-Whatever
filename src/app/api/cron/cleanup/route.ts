import { NextResponse } from "next/server";
import { cleanupSessions } from "@/lib/system/maintenance/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Deletes expired sessions and old visitor events. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const result = await cleanupSessions();
  if (result.status !== "SUCCESS") {
    console.error("[Cleanup] Nightly cleanup failed:", result.errors);
    return NextResponse.json({ ok: false, error: "Cleanup failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...result.details });
}
