import type { EnrichedReel, InstagramReel, MatchedPiece } from "./types";

const REEL_CODE_RE = /instagram\.com\/(?:[^/]+\/)?reels?\/([A-Za-z0-9_-]+)/i;

/**
 * Extract the Instagram reel shortcode from any `/reel/<code>` or `/reels/<code>` URL.
 * Returns null if the URL does not contain a valid reel path.
 */
export function extractReelCode(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = REEL_CODE_RE.exec(url.trim());
  return match ? match[1] : null;
}

/**
 * Match Instagram reels to written pieces by their `/reel/` or `/reels/` shortcode.
 * Never mutates any piece; returns enriched reels and the list of unmatched reels.
 */
export function matchReelsToPieces(
  reels: InstagramReel[],
  pieces: MatchedPiece[],
): {
  enriched: EnrichedReel[];
  unmatched: EnrichedReel[];
  matchedCount: number;
} {
  const byCode = new Map<string, MatchedPiece>();
  for (const piece of pieces) {
    const code = extractReelCode(piece.reelUrl);
    if (code && !byCode.has(code)) {
      byCode.set(code, piece);
    }
  }

  const enriched: EnrichedReel[] = reels.map((reel) => {
    const shortcode = extractReelCode(reel.url);
    const piece = shortcode ? (byCode.get(shortcode) ?? null) : null;
    return { ...reel, shortcode, piece };
  });

  const unmatched = enriched.filter((r) => r.piece === null);
  return {
    enriched,
    unmatched,
    matchedCount: enriched.length - unmatched.length,
  };
}
