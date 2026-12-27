"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Fuse, { type IFuseOptions } from "fuse.js";
import { bengaliSearchKey, normalizeBengali } from "@/lib/bengali";
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from "@/lib/nav";

/**
 * Shared search machinery for the ⌘K dialog and the /search page.
 *
 * The index is a single JSON payload fetched from /api/search-index and matched
 * entirely in the browser. For a corpus of this size that is both faster and
 * cheaper than a query per keystroke — and it means the third keystroke is
 * instant, which is the one that decides whether search feels usable.
 */

export type SearchDoc = {
  slug: string;
  kind: "RACHANA" | "BLOG" | "DOCUMENTARY";
  titleBn: string;
  titleEn: string | null;
  excerptBn: string;
  tagsText: string;
  authorsText: string;
  /** Missing from copies of the index cached before this field existed. */
  authors?: string[];
  readingMinutes: number;
  /** Consonant skeleton of title + tags + authors, built server-side. */
  key: string;
};

/** Matched against the display text a reader actually typed. */
const DISPLAY_OPTIONS: IFuseOptions<SearchDoc> = {
  includeScore: true,
  threshold: 0.38,
  ignoreLocation: true,
  minMatchCharLength: 2,
  keys: [
    { name: "titleBn", weight: 3 },
    { name: "titleEn", weight: 1 },
    { name: "authorsText", weight: 2 },
    { name: "tagsText", weight: 1.5 },
    { name: "excerptBn", weight: 1 },
  ],
};

/** Matched against the folded skeleton, which absorbs Bengali spelling drift. */
const SKELETON_OPTIONS: IFuseOptions<SearchDoc> = {
  includeScore: true,
  threshold: 0.34,
  ignoreLocation: true,
  minMatchCharLength: 2,
  keys: [{ name: "key", weight: 1 }],
};

export const MIN_QUERY = 2;

const SEARCH_PAGES: NavItem[] = [
  { href: "/", labelEn: "Home", labelBn: "প্রচ্ছদ" },
  ...PRIMARY_NAV,
  ...SECONDARY_NAV,
  { href: "/bookmarks", labelEn: "Bookmarks", labelBn: "পরে পড়ব" },
];

/**
 * Two passes, merged by best score. The display pass catches what the reader
 * literally typed; the skeleton pass catches রবিন্দ্রনাথ when the piece says
 * রবীন্দ্রনাথ. Running both and keeping the better score is far more forgiving
 * than either alone.
 */
export function matchDocs(
  indexes: { display: Fuse<SearchDoc>; skeleton: Fuse<SearchDoc> } | null,
  query: string,
  limit = 12,
): SearchDoc[] {
  const trimmed = query.trim();
  if (!indexes || trimmed.length < MIN_QUERY) return [];

  const best = new Map<string, { doc: SearchDoc; score: number }>();
  const absorb = (hits: { item: SearchDoc; score?: number }[]) => {
    for (const hit of hits) {
      const score = hit.score ?? 1;
      const existing = best.get(hit.item.slug);
      if (!existing || score < existing.score) {
        best.set(hit.item.slug, { doc: hit.item, score });
      }
    }
  };

  absorb(indexes.display.search(trimmed));

  const skeleton = bengaliSearchKey(trimmed);
  if (skeleton.length >= MIN_QUERY) absorb(indexes.skeleton.search(skeleton));

  return [...best.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((r) => r.doc);
}

/** Site pages whose name starts with the query, in either language. */
export function matchPages(query: string, limit = 3): NavItem[] {
  const typed = query.trim().toLowerCase();
  if (typed.length < MIN_QUERY) return [];
  const bengali = normalizeBengali(typed);
  return SEARCH_PAGES.filter(
    (page) =>
      page.labelEn.toLowerCase().startsWith(typed) ||
      normalizeBengali(page.labelBn).startsWith(bengali),
  ).slice(0, limit);
}

export const KINDS = ["RACHANA", "BLOG", "DOCUMENTARY"] as const;

export type SearchFilters = { query: string; kind: SearchDoc["kind"] | null; author: string | null };

export function readFilters(params: { get(name: string): string | null }): SearchFilters {
  return {
    query: params.get("q") ?? "",
    kind: KINDS.find((kind) => kind === params.get("kind")) ?? null,
    author: params.get("author") || null,
  };
}

/** The address for a search, so a filtered search can be shared or reloaded. */
export function searchHref({ query, kind, author }: SearchFilters): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (kind) params.set("kind", kind);
  if (author) params.set("author", author);
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}

export function filterDocs(docs: SearchDoc[], { kind, author }: Pick<SearchFilters, "kind" | "author">) {
  return docs.filter(
    (doc) => (!kind || doc.kind === kind) && (!author || !!doc.authors?.includes(author)),
  );
}

export function useSearchIndex({ eager = false }: { eager?: boolean } = {}) {
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    // A ref-free guard is fine here: both callers are idempotent, and the
    // worst case is one redundant fetch of a cached JSON file.
    if (docs || loading) return;
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/search-index");
      if (!res.ok) throw new Error("Search unavailable");
      const data: unknown = await res.json();
      if (!Array.isArray(data)) throw new Error("Invalid search index");
      setDocs(data as SearchDoc[]);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [docs, loading]);

  useEffect(() => {
    if (eager) void load();
    // Only on mount — `load` changes identity as its own state settles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eager]);

  const indexes = useMemo(() => {
    if (!docs) return null;
    return {
      display: new Fuse(docs, DISPLAY_OPTIONS),
      skeleton: new Fuse(docs, SKELETON_OPTIONS),
    };
  }, [docs]);

  return { docs, indexes, loading, error, load };
}

export const KIND_PATH: Record<SearchDoc["kind"], string> = {
  RACHANA: "/writing",
  BLOG: "/blog",
  DOCUMENTARY: "/documentary",
};

export const KIND_LABEL: Record<SearchDoc["kind"], string> = {
  RACHANA: "রচনা",
  BLOG: "ব্লগ",
  DOCUMENTARY: "ডকুমেন্টারি",
};
