"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { EnrichedReel } from "@/lib/instagram/types";
import {
  formatIN,
  formatISTDate,
  formatPct,
  formatPct100,
  formatSeconds,
  formatSignedIN,
} from "@/lib/instagram/format";
import { ReelCover } from "./reel-cover";

type SortKey = "published" | "views" | "gain24" | "likes" | "engagement_rate";

export function ReelsTable({ reels }: { reels: EnrichedReel[] }) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("published");
  const [onlyUnmatched, setOnlyUnmatched] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reels
      .filter((r) => {
        if (onlyUnmatched && r.piece !== null) return false;
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          (r.piece?.titleBn.toLowerCase().includes(q) ?? false) ||
          (r.shortcode?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => (b[sortBy] ?? -1) - (a[sortBy] ?? -1));
  }, [reels, query, sortBy, onlyUnmatched]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reel title, piece, or shortcode…"
            aria-label="Search reels"
            className="w-full rounded-md border border-rule bg-surface-raised py-2 pl-9 pr-3 font-sans text-sm text-content placeholder:text-content-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-xs text-content-soft">
            <input
              type="checkbox"
              checked={onlyUnmatched}
              onChange={(e) => setOnlyUnmatched(e.target.checked)}
              className="rounded border-rule text-accent focus:ring-accent"
            />
            Unmatched only
          </label>

          <label className="inline-flex items-center gap-2 font-mono text-xs text-content-soft">
            Sort:
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-md border border-rule bg-surface-raised px-2.5 py-1.5 font-sans text-xs text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="published">Newest</option>
              <option value="views">Most views</option>
              <option value="gain24">24h gain</option>
              <option value="likes">Most likes</option>
              <option value="engagement_rate">Engagement rate</option>
            </select>
          </label>
        </div>
      </div>

      <p className="font-mono text-xs text-content-faint">
        Showing {formatIN(filtered.length)} of {formatIN(reels.length)} reels
      </p>

      <div className="overflow-x-auto rounded-lg border border-rule bg-surface-raised">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-rule font-mono text-[11px] uppercase text-content-faint">
              <th className="p-3">Reel</th>
              <th className="p-3 text-right">Views</th>
              <th className="p-3 text-right">24h</th>
              <th className="p-3 text-right">Likes</th>
              <th className="p-3 text-right">Eng. rate</th>
              <th className="p-3 text-right">Avg watch</th>
              <th className="p-3 text-right">Skip rate</th>
              <th className="p-3">Linked piece</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-surface/60">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <ReelCover src={r.cover} alt={r.title} className="h-12 w-9 shrink-0" />
                    <div className="min-w-0 max-w-xs">
                      <Link
                        href={`/admin/instagram/reels/${encodeURIComponent(r.id)}`}
                        className="font-bengali block truncate text-sm font-medium text-content hover:text-accent"
                      >
                        {r.title}
                      </Link>
                      <span className="font-mono text-[11px] text-content-faint">
                        {formatISTDate(r.published)}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-right font-mono font-semibold tabular-nums text-content">
                  {formatIN(r.views)}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-content-soft">
                  {formatSignedIN(r.gain24)}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-content-soft">
                  {formatIN(r.likes)}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-content-soft">
                  {formatPct(r.engagement_rate)}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-content-soft">
                  {formatSeconds(r.avg_seconds)}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-content-soft">
                  {formatPct100(r.skip_rate)}
                </td>
                <td className="p-3">
                  {r.piece ? (
                    <Link
                      href={`/admin/pieces/${r.piece.id}`}
                      className="font-bengali text-xs text-accent hover:underline"
                    >
                      {r.piece.titleBn}
                    </Link>
                  ) : (
                    <span className="font-mono text-[11px] text-content-faint">Unmatched</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
