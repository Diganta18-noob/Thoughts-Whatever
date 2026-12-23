import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { forbidUnless } from "@/lib/admin-api";
import { runMaintenance } from "@/lib/system/maintenance/orchestrator";
import { runMasterPipeline } from "@/lib/automation/pipeline";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ message: "Maintenance API Ready. Use POST to trigger." });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const denied = forbidUnless(admin, "system", "update");
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "run-full-pipeline") {
      const report = await runMasterPipeline();
      return NextResponse.json({ ok: true, message: "Pipeline executed successfully", report });
    }

    const report = await runMaintenance();
    return NextResponse.json({ ok: true, report });
  } catch (err: any) {
    console.error("Maintenance trigger error:", err);
    return NextResponse.json({ error: "Maintenance trigger failed" }, { status: 500 });
  }
}
