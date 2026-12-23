import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { forbidUnless } from "@/lib/admin-api";
import { KIND_META } from "@/lib/nav";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: Request,
  _props: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const denied = forbidUnless(admin, "content", "publish");
  if (denied) return denied;

  try {
    const body = await req.json();
    const { episodeOrders } = body; // Array of { pieceId: string, seriesOrder: number }

    if (!Array.isArray(episodeOrders)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    // Update orders in a transaction
    await prisma.$transaction(
      episodeOrders.map((item: { pieceId: string; seriesOrder: number }) =>
        prisma.piece.update({
          where: { id: item.pieceId },
          data: { seriesOrder: item.seriesOrder },
        })
      )
    );

    revalidatePath("/");
    revalidatePath("/series");
    revalidatePath("/series/[slug]", "page");
    // A reorder also changes navigation on neighboring episodes.
    for (const { path } of Object.values(KIND_META)) revalidatePath(`${path}/[slug]`, "page");

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to reorder series episodes:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
