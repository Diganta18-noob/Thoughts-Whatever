/** Shown when someone without publish rights edits a live or scheduled piece. */
export const PROTECTED_PIECE_MESSAGE = "Only someone who can publish may change a published or scheduled piece.";

/** Scheduled pieces go live unattended, so they need the same protection as live ones. */
export function isProtectedPiece(piece: { status: string; reviewStatus: string | null }) {
  return piece.status === "PUBLISHED" || piece.reviewStatus === "scheduled";
}

/**
 * The same rule as a write condition, so a piece scheduled between the check
 * and the write stays protected. Prisma reports no match as P2025.
 */
export function editablePieceWhere(id: string, canPublish: boolean) {
  return {
    id,
    // reviewStatus is nullable, and SQL `<>` never matches NULL.
    ...(canPublish
      ? {}
      : {
          status: { not: "PUBLISHED" as const },
          OR: [{ reviewStatus: null }, { reviewStatus: { not: "scheduled" } }],
        }),
  };
}

export class ProtectedPieceError extends Error {
  constructor() {
    super(PROTECTED_PIECE_MESSAGE);
  }
}

export function isNoMatchError(error: unknown) {
  return (error as { code?: unknown } | null)?.code === "P2025";
}
