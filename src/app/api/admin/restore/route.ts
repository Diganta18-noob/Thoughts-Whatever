import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { forbidUnless } from "@/lib/admin-api";
import { restoreBackup } from "@/lib/system/restore/orchestrator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const denied = forbidUnless(admin, "system", "manage");
  if (denied) return denied;

  try {
    const body = await req.json();
    const { backupId, scope } = body;

    if (!backupId || typeof backupId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(backupId)) {
      return NextResponse.json({ error: "Invalid or malformed backupId format" }, { status: 400 });
    }

    const result = await restoreBackup(backupId, { scope });
    return NextResponse.json({ ok: true, result });
  } catch (err: any) {
    console.error("Backup restoration error:", err);
    return NextResponse.json({ error: "Restoration failed. Please check server logs." }, { status: 500 });
  }
}

