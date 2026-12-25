/**
 * Shape of one "attention" beacon. A reader's session sends several — one
 * every ~20 seconds of reading and one when the tab is hidden — each holding
 * only the time accumulated since the previous one, so the server can simply
 * add them up.
 *
 *   activeMs   time the tab was visible and the reader was active
 *   depth      deepest point reached in the piece, 0–100
 *   blocks     { "<index>": ms } — time each paragraph/quote/heading/image spent
 *              in the reading band of the screen during this interval
 *   total      number of blocks in the piece (lets the admin page spot layout changes)
 *   layout     sent once per session: short text of each block, so the admin can
 *              show which paragraph an index refers to
 */
export type AttentionMetadata = {
  activeMs: number;
  depth: number;
  blocks: Record<string, number>;
  total: number;
  layout?: string[];
  seq: number;
};

export const MAX_BLOCKS = 400;
const MAX_INTERVAL_MS = 10 * 60 * 1000; // a single beacon never covers more than 10 minutes
const SNIPPET_CHARS = 90;
const MAX_LAYOUT_CHARS = 12_000; // all snippets together, so one beacon stays small to store

function clampInt(value: unknown, min: number, max: number): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function sanitizeAttentionMetadata(raw: unknown): AttentionMetadata | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;

  const activeMs = clampInt(input.activeMs, 0, MAX_INTERVAL_MS);
  const depth = clampInt(input.depth, 0, 100);
  const total = clampInt(input.total, 0, MAX_BLOCKS);
  const seq = clampInt(input.seq, 0, 10_000) ?? 0;
  if (activeMs === null || depth === null || total === null) return null;

  const blocks: Record<string, number> = {};
  if (input.blocks && typeof input.blocks === "object" && !Array.isArray(input.blocks)) {
    for (const [key, value] of Object.entries(input.blocks as Record<string, unknown>)) {
      const index = clampInt(key, 0, MAX_BLOCKS - 1);
      const ms = clampInt(value, 0, MAX_INTERVAL_MS);
      if (index === null || ms === null || ms === 0 || String(index) !== key) continue;
      blocks[key] = ms;
      if (Object.keys(blocks).length >= MAX_BLOCKS) break;
    }
  }

  let layout: string[] | undefined;
  if (Array.isArray(input.layout)) {
    const items = input.layout.slice(0, MAX_BLOCKS);
    const maxChars = Math.min(SNIPPET_CHARS, Math.floor(MAX_LAYOUT_CHARS / Math.max(1, items.length)));
    layout = items
      .map((item) => (typeof item === "string" ? item.replace(/\s+/g, " ").trim().slice(0, maxChars) : ""));
  }

  return { activeMs, depth, blocks, total, seq, ...(layout ? { layout } : {}) };
}
