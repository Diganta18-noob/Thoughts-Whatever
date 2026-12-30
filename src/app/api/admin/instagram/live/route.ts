import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { getInstagramLiveData } from "@/lib/instagram/data";

export async function GET() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const live = await getInstagramLiveData();
  return NextResponse.json(
    { ok: true, live },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
