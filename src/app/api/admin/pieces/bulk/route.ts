import { z } from "zod";
import { fail, guard, ok, readBody, revalidatePiece } from "@/lib/admin-api";
import { publicationState } from "@/lib/admin-pieces";
import { auditPieceAction } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { editablePieceWhere, isProtectedPiece, PROTECTED_PIECE_MESSAGE } from "@/lib/piece-protection";
import { prisma } from "@/lib/prisma";
import { createRevisionSnapshot } from "@/lib/revisions";
import { runAfterResponse } from "@/lib/runtime";
import { MAX_BULK_PIECES, pieceStatusSchema } from "@/lib/validation";

export const runtime = "nodejs";

const bulkSchema = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1)
    .max(MAX_BULK_PIECES)
    .transform((ids) => [...new Set(ids)]),
  status: pieceStatusSchema,
});

const AUDIT_ACTION = { PUBLISHED: "publish", DRAFT: "unpublish", ARCHIVED: "archive" } as const;

/**
 * Changes the status of several pieces. Each piece follows the same rules as a
 * single save and succeeds or fails alone, so one bad piece cannot block the
 * rest; the answer names every piece that was left as it was.
 */
export async function POST(request: Request) {
  const gate = await guard("content", "update");
  if ("response" in gate) return gate.response;
  const { admin } = gate;

  const body = await readBody(request, bulkSchema);
  if ("response" in body) return body.response;
  const { ids, status } = body.data;

  const canPublish = hasPermission(admin.role, "content", "publish");
  if (status === "PUBLISHED" && !canPublish) return fail("Forbidden.", 403);

  const pieces = await prisma.piece.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, slug: true, kind: true, titleBn: true, bodyBn: true,
      status: true, reviewStatus: true, publishedAt: true,
    },
    take: MAX_BULK_PIECES,
  });
  const byId = new Map(pieces.map((piece) => [piece.id, piece]));

  const changed: string[] = [];
  const scheduled: string[] = [];
  const failed: { id: string; titleBn?: string; error: string }[] = [];

  // One at a time: a Workers request has only a few database connections.
  for (const id of ids) {
    const piece = byId.get(id);
    const reject = (error: string) => failed.push({ id, titleBn: piece?.titleBn, error });

    if (!piece) {
      reject("Piece not found.");
      continue;
    }
    if (!canPublish && isProtectedPiece(piece)) {
      reject(PROTECTED_PIECE_MESSAGE);
      continue;
    }
    if (status === "PUBLISHED" && !piece.bodyBn.trim()) {
      reject("It has no text yet.");
      continue;
    }

    // A future date schedules the piece, exactly as saving it in the editor does.
    const next = publicationState(status, piece.publishedAt?.toISOString());
    // Otherwise a scheduled piece moved to draft would still go live on its date.
    const reviewStatus = next.reviewStatus ?? "draft";
    if (piece.status === next.status && (piece.reviewStatus ?? "draft") === reviewStatus) continue;

    try {
      await createRevisionSnapshot(id, {
        editedBy: admin.id,
        editedByEmail: admin.email,
        editedByName: admin.nameBn || undefined,
        changeSummary: `Bulk change to ${status.toLowerCase()}`,
        status: piece.status,
      });
      const { count } = await prisma.piece.updateMany({
        // Skips a piece that someone else changed since it was read above.
        where: {
          AND: [
            editablePieceWhere(id, canPublish),
            { status: piece.status, reviewStatus: piece.reviewStatus },
          ],
        },
        data: {
          status: next.status,
          reviewStatus,
          publishedAt: next.publishedAt,
          ...(next.status === "PUBLISHED"
            ? { previewToken: null, previewExpiresAt: null, reviewComments: [] }
            : {}),
        },
      });
      if (!count) {
        reject("Someone else changed it just now. Reload and try again.");
        continue;
      }
    } catch (error) {
      console.error("bulk piece update failed", id, error);
      reject("Could not save.");
      continue;
    }

    const isScheduled = reviewStatus === "scheduled";
    (isScheduled ? scheduled : changed).push(id);
    revalidatePiece({ kind: piece.kind, slug: piece.slug });
    runAfterResponse(
      auditPieceAction(isScheduled ? "update" : AUDIT_ACTION[status], piece, {
        metadata: { bulk: true, from: piece.status, to: next.status, reviewStatus },
      }),
    );
  }

  return ok({ changed, scheduled, failed });
}
