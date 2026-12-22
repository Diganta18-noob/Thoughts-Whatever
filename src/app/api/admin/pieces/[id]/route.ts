import { runAfterResponse } from "@/lib/runtime";
import { auditPieceAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { guard, ok, fail, readBody, revalidatePiece } from "@/lib/admin-api";
import { isSlugTaken, updatePiece } from "@/lib/admin-pieces";
import { pieceInputSchema } from "@/lib/validation";
import { hasPermission } from "@/lib/permissions";
import { isNoMatchError, isProtectedPiece, PROTECTED_PIECE_MESSAGE } from "@/lib/piece-protection";

export const runtime = "nodejs";

type RouteProps = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: Request, props: RouteProps) {
  const gate = await guard();
  if ("response" in gate) return gate.response;
  if (!hasPermission(gate.admin.role, "content", "update")) return fail("Forbidden.", 403);

  const rawParams = await props?.params;
  let id = rawParams?.id;
  if (!id) {
    const url = new URL(request.url);
    const parts = url.pathname.split("?")[0].split("/");
    id = parts[parts.length - 1];
  }

  if (!id) {
    return fail("Invalid ID format.", 400);
  }

  const body = await readBody(request, pieceInputSchema);

  if ("response" in body) return body.response;
  const canPublish = hasPermission(gate.admin.role, "content", "publish");
  if (body.data.status === "PUBLISHED" && !canPublish) return fail("Forbidden.", 403);

  // Read the old slug and kind first: after the update they are gone, and both
  // old URLs need their caches cleared or a renamed piece stays live at two
  // addresses until the next revalidation window.
  const before = await prisma.piece.findUnique({
    where: { id },
    select: { slug: true, kind: true, status: true, reviewStatus: true },
  });
  if (!before) return fail("Piece not found.", 404);
  if (!canPublish && isProtectedPiece(before)) return fail(PROTECTED_PIECE_MESSAGE, 403);

  try {
    // Phase 2: Capture revision snapshot of current piece state before applying updates
    const { createRevisionSnapshot } = await import("@/lib/revisions");
    const { requireAdmin } = await import("@/lib/auth");
    const currentAdmin = await requireAdmin();

    await createRevisionSnapshot(id, {
      editedBy: currentAdmin?.id,
      editedByEmail: currentAdmin?.email,
      editedByName: currentAdmin?.nameBn || undefined,
      changeSummary: `Update "${body.data.titleBn}"`,
      status: body.data.status,
    }).catch((e) => console.error("[Revision] Snapshot error:", e));

    const piece = await updatePiece(id, body.data, canPublish);
    runAfterResponse(auditPieceAction("update", { id: piece.id, slug: piece.slug, titleBn: body.data.titleBn }));
    revalidatePiece({
      kind: piece.kind,
      slug: piece.slug,
      previousSlug: before.slug,
      previousKind: before.kind,
    });
    return ok({ id: piece.id, slug: piece.slug });
  } catch (error) {
    if (isSlugTaken(error)) {
      return fail("This slug is used in another piece.", 409);
    }
    if (!canPublish && isNoMatchError(error)) return fail(PROTECTED_PIECE_MESSAGE, 403);
    console.error("updatePiece failed", error);
    return fail(error instanceof Error ? error.message : "Could not save.", 500);
  }
}

export async function DELETE(request: Request, props: RouteProps) {
  const gate = await guard();
  if ("response" in gate) return gate.response;
  if (!hasPermission(gate.admin.role, "content", "delete")) return fail("Forbidden.", 403);

  const rawParams = await props?.params;
  let id = rawParams?.id;
  if (!id) {
    const url = new URL(request.url);
    const parts = url.pathname.split("?")[0].split("/");
    id = parts[parts.length - 1];
  }

  if (!id) return fail("Invalid ID format.", 400);

  const piece = await prisma.piece.findUnique({
    where: { id },
    select: { id: true, slug: true, kind: true, titleBn: true },
  });
  if (!piece) return fail("Piece not found.", 404);

  await prisma.piece.delete({ where: { id } });
  runAfterResponse(auditPieceAction("delete", { id: piece.id, slug: piece.slug, titleBn: piece.titleBn }));
  revalidatePiece({ kind: piece.kind, slug: piece.slug });

  return ok();
}
