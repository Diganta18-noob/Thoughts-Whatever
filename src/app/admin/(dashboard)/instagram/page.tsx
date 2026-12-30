import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import {
  formatIN,
  formatISTDate,
  formatPct,
  formatSignedIN,
} from "@/lib/instagram/format";
import {
  EmptySnapshot,
  FormulaNote,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";
import { OverviewTrendChart } from "@/components/admin/instagram/interactive-charts";

export const dynamic = "force-dynamic";

export default async function InstagramOverviewPage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { report, reels, matchedCount, unmatchedReels, outboundClicks } =
    await getInstagramDashboardData();

  if (!report) {
    return (
      <div className="space-y-6">
        <InstagramHeader
          activeHref="/admin/instagram"
          title="Instagram"
          subtitle="Private analytics for @thoughts.whatever, collected on Oracle."
          readAt={null}
        />
        <EmptySnapshot />
      </div>
    );
  }

  const acc = report.account;
  const totals = acc.totals;
  const gain12 = acc.window;
  const gain24 = acc.periods?.day;

  const bestReels = [...reels]
    .filter((r) => r.views !== null)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 5);

  const risingReels = [...reels]
    .filter((r) => r.gain24 !== null && r.gain24 > 0)
    .sort((a, b) => (b.gain24 ?? 0) - (a.gain24 ?? 0))
    .slice(0, 5);

  const byPublishDate = new Map<string, number>();
  for (const r of reels) {
    if (r.views === null) continue;
    const d = new Date(r.published * 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    byPublishDate.set(d, (byPublishDate.get(d) ?? 0) + r.views);
  }
  const publishedDaily = [...byPublishDate.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-8">
      <InstagramHeader
        activeHref="/admin/instagram"
        title="Instagram"
        subtitle="Private analytics for @thoughts.whatever, collected on Oracle."
        readAt={acc.read_at}
        ok={acc.ok}
        note={acc.note}
      />

      {/* Lead section: hero total views + key deltas */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="ig-hero flex flex-col justify-between rounded-lg border border-rule bg-surface-raised p-6 sm:p-8 lg:col-span-5">
          <p className="font-sans text-xs text-content-soft">
            Total reel views
          </p>
          <p className="mt-3 font-serif text-5xl font-semibold tracking-tight tabular-nums text-content">
            {formatIN(totals?.views)}
          </p>
          <FormulaNote formula={`Across ${formatIN(acc.videos)} reels · Engagement rate ${formatPct(totals?.engagement_rate)} ((likes+comments+shares+saves) ÷ views)`} />

          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-rule pt-4">
            <div>
              <p className="font-sans text-xs text-content-soft">Followers</p>
              <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-content">
                {formatIN(acc.followers)}
              </p>
            </div>
            <div>
              <p className="font-sans text-xs text-content-soft">Typical reel</p>
              <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-content">
                {formatIN(acc.typical)}
              </p>
              <FormulaNote formula="Median views per reel" />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="rounded-lg border border-rule bg-surface-raised p-5">
            <p className="font-sans text-xs text-content-soft">
              12-hour gain
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-content">
              {formatSignedIN(gain12?.views)}
            </p>
            <FormulaNote formula="Later reading − earlier reading" />
            <p className="mt-2 font-mono text-xs text-content-soft">
              Followers: {formatSignedIN(gain12?.followers)} · Likes: {formatSignedIN(gain12?.likes)}
            </p>
          </div>

          <div className="rounded-lg border border-rule bg-surface-raised p-5">
            <p className="font-sans text-xs text-content-soft">
              24-hour gain
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-content">
              {formatSignedIN(gain24?.views)}
            </p>
            <FormulaNote formula="Later reading − earlier reading (24h)" />
            <p className="mt-2 font-mono text-xs text-content-soft">
              Followers: {formatSignedIN(gain24?.followers)} · Likes: {formatSignedIN(gain24?.likes)}
            </p>
          </div>

          <div className="rounded-lg border border-rule bg-surface-raised p-5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-sans text-xs text-content-soft">
                  Linked written pieces
                </p>
                <p className="mt-1 font-sans text-sm text-content">
                  <span className="font-mono font-semibold">{formatIN(matchedCount)}</span> matched ·{" "}
                  <span className="font-mono font-semibold">{formatIN(unmatchedReels.length)}</span> unmatched
                </p>
              </div>
              <div className="text-right">
                <p className="font-sans text-xs text-content-soft">
                  Outbound clicks to Instagram
                </p>
                <p className="font-mono text-xs text-content-soft">
                  {formatIN(outboundClicks.reelClicks)} reel · {formatIN(outboundClicks.instagramClicks)} profile
                </p>
                <FormulaNote formula="Readers leaving the site for Instagram (not visitors from Instagram)" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Views */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-medium text-content">Views by day (IST)</h2>
            <FormulaNote formula="Account views per finished India-time calendar day (up to 48h Meta lag)" />
          </div>
          <Link href="/admin/instagram/live" className="font-mono text-xs text-accent hover:underline">
            Open live counter →
          </Link>
        </div>
        <OverviewTrendChart daily={report.daily} published={publishedDaily} totals={report.totals} />
      </section>

      {/* Best & Rising Reels */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-rule bg-surface-raised p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-content">Best reels</h2>
            <Link href="/admin/instagram/reels" className="font-mono text-xs text-accent hover:underline">
              All {formatIN(reels.length)} reels →
            </Link>
          </div>
          {bestReels.length === 0 ? (
            <p className="font-sans text-xs text-content-faint">No reels recorded yet.</p>
          ) : (
            <ul className="divide-y divide-rule">
              {bestReels.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/instagram/reels/${encodeURIComponent(r.id)}`}
                      className="font-bengali block truncate text-sm font-medium text-content hover:text-accent"
                    >
                      {r.title}
                    </Link>
                    <p className="font-mono text-[11px] text-content-faint">
                      {formatISTDate(r.published)} · Eng {formatPct(r.engagement_rate)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-content">
                    {formatIN(r.views)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-rule bg-surface-raised p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-content">Fastest risers (24h)</h2>
              <FormulaNote formula="Views gained in the last 24 hours" />
            </div>
            <Link href="/admin/instagram/advice" className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline">
              What to do <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          {risingReels.length === 0 ? (
            <p className="font-sans text-xs text-content-faint">
              Needs two readings ~24 hours apart to measure 24-hour gains.
            </p>
          ) : (
            <ul className="divide-y divide-rule">
              {risingReels.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/instagram/reels/${encodeURIComponent(r.id)}`}
                      className="font-bengali block truncate text-sm font-medium text-content hover:text-accent"
                    >
                      {r.title}
                    </Link>
                    <p className="font-mono text-[11px] text-content-faint">
                      Total {formatIN(r.views)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatSignedIN(r.gain24)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
