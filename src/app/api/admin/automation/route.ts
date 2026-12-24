import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { forbidUnless } from "@/lib/admin-api";
import { auditSystemAction } from "@/lib/audit";
import { runMasterPipeline, isPipelineRunning } from "@/lib/automation/pipeline";
import { getLiveAutomationState } from "@/lib/system/automation-state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }

  try {
    const status = await getLiveAutomationState();
    return NextResponse.json(
      { ok: true, status },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (err) {
    console.error("[AutomationStatus] Failed to load automation status:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }
  const denied = forbidUnless(admin, "system", "update");
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action || "run-full-pipeline";

    if (isPipelineRunning()) {
      return NextResponse.json(
        { ok: false, error: "Pipeline is currently running." },
        {
          status: 409,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
        }
      );
    }

    if (action === "run-full-pipeline") {
      await auditSystemAction("pipeline_trigger", `Admin ${admin.email} triggered full pipeline manually`);
      const report = await runMasterPipeline();
      return NextResponse.json(
        { ok: true, message: "Pipeline executed successfully", report },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
        }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Unknown action" },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (err) {
    console.error("[AutomationPipeline] Pipeline execution failure:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }
}
