import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import { formatIN, formatPct, median } from "@/lib/instagram/format";
import type { EvidenceLevel } from "@/lib/instagram/types";
import {
  EmptySnapshot,
  EvidenceBadge,
  FormulaNote,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";

export const dynamic = "force-dynamic";

function evidenceOf(n: number): EvidenceLevel {
  return n < 10 ? "weak" : n < 30 ? "medium" : "strong";
}

export default async function InstagramComparePage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { report, reels } = await getInstagramDashboardData();

  if (!report) {
    return (
      <div className="space-y-6">
        <InstagramHeader
          activeHref="/admin/instagram/compare"
          title="Compare"
          subtitle="Series, weekday, reel length, and week-over-week comparisons."
          readAt={null}
        />
        <EmptySnapshot />
      </div>
    );
  }

  // Week-over-week (IST Monday-start weeks)
  const weeks = report.weeks;
  const thisWeek = weeks.length >= 1 ? weeks[weeks.length - 1] : null;
  const lastWeek = weeks.length >= 2 ? weeks[weeks.length - 2] : null;
  const weekDelta =
    thisWeek && lastWeek && lastWeek[1] > 0
      ? (thisWeek[1] - lastWeek[1]) / lastWeek[1]
      : null;

  // Series grouping from linked Piece.series
  const seriesMap = new Map<string, { titleBn: string; views: number[] }>();
  for (const r of reels) {
    if (r.piece?.series && r.views !== null) {
      const s = r.piece.series;
      if (!seriesMap.has(s.id)) seriesMap.set(s.id, { titleBn: s.titleBn, views: [] });
      seriesMap.get(s.id)!.views.push(r.views);
    }
  }
  const seriesRows = [...seriesMap.values()]
    .map((s) => ({
      titleBn: s.titleBn,
      typical: median(s.views),
      n: s.views.length,
      evidence: evidenceOf(s.views.length),
    }))
    .sort((a, b) => (b.typical ?? 0) - (a.typical ?? 0));

  // Reel length where known
  const withDuration = reels.filter((r) => r.duration !== null && r.views !== null);

  return (
    <div className="space-y-8">
      <InstagramHeader
        activeHref="/admin/instagram/compare"
        title="Compare"
        subtitle="All comparisons use median views so one outlier reel cannot skew the typical result."
        readAt={report.account.read_at}
        ok={report.account.ok}
        note={report.account.note}
      />

      {/* Lead: This week vs last week */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-rule bg-surface-raised p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
            This week vs last week (IST)
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-content">
            {thisWeek ? `${formatIN(thisWeek[1])} typical` : "—"}
          </p>
          <FormulaNote formula="Median views per upload in each Monday-start IST week" />
          <div className="mt-4 flex flex-wrap gap-6 font-mono text-xs text-content-soft">
            <span>This week ({thisWeek?.[0] ?? "—"}): {formatIN(thisWeek?.[2] ?? null)} {thisWeek?.[2] === 1 ? "reel" : "reels"}</span>
            <span>Last week ({lastWeek?.[0] ?? "—"}): {formatIN(lastWeek?.[1] ?? null)} ({formatIN(lastWeek?.[2] ?? null)} {lastWeek?.[2] === 1 ? "reel" : "reels"})</span>
            <span>Change: {weekDelta !== null ? `${weekDelta >= 0 ? "+" : ""}${formatPct(weekDelta)}` : "—"}</span>
          </div>
        </div>

        <div className="rounded-lg border border-rule bg-surface-raised p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
            Reel length
          </p>
          {withDuration.length === 0 ? (
            <div className="mt-2 space-y-1">
              <p className="font-serif text-2xl font-semibold text-content">—</p>
              <p className="font-sans text-xs text-content-soft">
                Meta’s Instagram Reels API does not return video duration, so reel length is unknown here.
              </p>
            </div>
          ) : (
            <p className="mt-2 font-mono text-sm text-content">
              {formatIN(withDuration.length)} reels with known duration.
            </p>
          )}
        </div>
      </section>

      {/* Series Comparison */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">By series</h2>
        <FormulaNote formula="Grouped from linked Piece.series; median views per reel" />
        {seriesRows.length === 0 ? (
          <p className="mt-3 font-sans text-xs text-content-faint">
            No reels are linked to a series yet.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {seriesRows.map((s) => (
              <div key={s.titleBn} className="rounded border border-rule bg-surface p-4">
                <p className="font-bengali text-sm font-semibold text-content">{s.titleBn}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-content">
                  {formatIN(s.typical)}
                </p>
                <div className="mt-2">
                  <EvidenceBadge level={s.evidence} count={s.n} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekday Comparison */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">By weekday (IST)</h2>
        <FormulaNote formula="Median views per reel by India-time day of upload" />
        <div className="mt-4 grid gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {report.weekdays.map((w) => (
            <div key={w.weekday} className="rounded border border-rule bg-surface p-3.5">
              <p className="font-mono text-xs text-content-faint">{w.weekday.slice(0, 3)}</p>
              <p className="mt-1 font-mono text-lg font-semibold text-content">{formatIN(w.typical)}</p>
              <div className="mt-2">
                <EvidenceBadge level={w.evidence} count={w.n} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
