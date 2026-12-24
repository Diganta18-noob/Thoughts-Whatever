import type { EditorPiece } from "@/components/admin/piece-editor";

/**
 * What the editor sends on save. Every field in `pieceInputSchema` must be
 * here: the server treats most missing fields as cleared. A test compares them.
 */
export function buildPiecePayload(form: Omit<EditorPiece, "id">, status: EditorPiece["status"]) {
  return {
    kind: form.kind,
    status,
    slug: (form.slug || "").trim(),
    titleBn: form.titleBn,
    titleEn: form.titleEn,
    subtitleBn: form.subtitleBn,
    dekBn: form.dekBn,
    bodyBn: form.bodyBn,
    excerptBn: form.excerptBn,
    coverImage: form.coverImage,
    coverImageWidth: form.coverImageWidth,
    coverImageHeight: form.coverImageHeight,
    thumbnailImage: form.thumbnailImage,
    reelUrl: form.reelUrl,
    videoUrl: form.videoUrl,
    audioUrl: form.audioUrl,
    audioSec: form.audioSec === "" ? null : form.audioSec,
    featured: form.featured,
    seoDescription: form.seoDescription,
    ogImage: form.ogImage,
    // The date input gives local wall-clock time; send an instant so the
    // server does not reinterpret it in whatever zone it happens to run in.
    publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : "",
    authorIds: form.authorIds,
    tagIds: form.tagIds,
    seriesId: form.seriesId,
    seriesOrder: form.seriesId && form.seriesOrder ? form.seriesOrder : null,
    sources: (form.sources || []).filter((s) => s?.label?.trim()),
    timeline: (form.timeline || []).filter((t) => t?.year?.trim() && t?.labelBn?.trim()),
  };
}
