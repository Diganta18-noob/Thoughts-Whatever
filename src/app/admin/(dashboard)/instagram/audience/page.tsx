import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import { formatHourIST, formatIN } from "@/lib/instagram/format";
import {
  EmptySnapshot,
  EvidenceBadge,
  FormulaNote,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";
import { InteractiveAudienceHourly } from "@/components/admin/instagram/interactive-charts";

export const dynamic = "force-dynamic";

export default async function InstagramAudiencePage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { report } = await getInstagramDashboardData();

  if (!report) {
    return (
      <div className="space-y-6">
        <InstagramHeader
          activeHref="/admin/instagram/audience"
          title="Audience timing"
          subtitle="Hourly views and likes measured in India time (IST)."
          readAt={null}
        />
        <EmptySnapshot />
      </div>
    );
  }

  const timing = report.timing;
  const busiestHours = timing.busiest_three?.hours ?? [];
  const dayGrid = new Map<string, Map<number, number>>();
  for (const [day, hr, views] of report.hours) {
    if (!dayGrid.has(day)) dayGrid.set(day, new Map());
    dayGrid.get(day)!.set(hr, views);
  }
  const days = [...dayGrid.keys()].sort().reverse().slice(0, 14);

  return (
    <div className="space-y-8">
      <InstagramHeader
        activeHref="/admin/instagram/audience"
        title="Audience timing"
        subtitle="Instagram gives no past views by hour, so hourly totals are measured from when the collector started."
        readAt={report.account.read_at}
        ok={report.account.ok}
        note={report.account.note}
      />

      {/* Lead: Busiest 3 hours + Upload caution */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-rule bg-surface-raised p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
              Busiest three hours (IST)
            </p>
            <EvidenceBadge level={timing.evidence} count={timing.full_days} unit="full days" />
          </div>

          <p className="mt-3 font-serif text-3xl font-semibold text-content">
            {timing.busiest_three
              ? busiestHours.map((h) => formatHourIST(h)).join(" → ")
              : "—"}
          </p>
          <FormulaNote formula="Best 3 consecutive hours; every full 24h IST day counts the same" />

          <p className="mt-4 rounded border border-amber-500/30 bg-amber-500/5 px-3 py-2 font-sans text-xs text-content-soft">
            A busy hour can simply reflect when you usually upload — it does not prove the best time to post.
          </p>
        </div>

        <div className="rounded-lg border border-rule bg-surface-raised p-6 lg:col-span-6">
          <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
            Best upload hour (IST)
          </p>
          <p className="mt-3 font-serif text-3xl font-semibold text-content">
            {timing.best_upload_hour
              ? `${formatHourIST(timing.best_upload_hour.hour)} (${formatIN(timing.best_upload_hour.typical)} typical)`
              : "Not enough reels yet"}
          </p>
          <FormulaNote formula="Highest median views, only for hours with at least 5 reels" />

          {report.audience_insights?.reason && (
            <p className="mt-4 font-mono text-[11px] text-content-faint">
              Meta audience insights note: {report.audience_insights.reason}
            </p>
          )}
        </div>
      </section>

      {/* Interactive Hourly Views & Likes Chart */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">Hourly rhythm (IST)</h2>
        <FormulaNote formula="Every full 24h IST day counts the same, so one viral day cannot dominate" />
        <div className="mt-4">
          <InteractiveAudienceHourly hourly={timing.hourly} busiestHours={busiestHours} />
        </div>
      </section>

      {/* Upload Hour Breakdown */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">Typical views by upload hour (IST)</h2>
        <FormulaNote formula="Median views per reel by the IST hour it was published (hours with < 5 reels cannot be named best)" />
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {timing.upload_hours
            .filter((u) => u.n > 0)
            .map((u) => (
              <div key={u.hour} className="rounded border border-rule bg-surface p-3 font-mono text-xs">
                <div className="flex items-center justify-between text-content-faint">
                  <span>{formatHourIST(u.hour)}</span>
                  <span>{u.n} {u.n === 1 ? "reel" : "reels"}</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-content">{formatIN(u.typical)}</p>
              </div>
            ))}
        </div>
      </section>

      {/* Day-by-hour Grid */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">Day-by-hour grid (IST)</h2>
        <FormulaNote formula="Views gained in each measured IST clock hour" />
        {days.length === 0 ? (
          <p className="mt-3 font-sans text-xs text-content-faint">
            No complete IST clock hours recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse font-mono text-[11px]">
              <thead>
                <tr className="border-b border-rule text-content-faint">
                  <th className="p-1.5 text-left">Day</th>
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} className="p-1 text-right">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {days.map((day) => {
                  const row = dayGrid.get(day)!;
                  return (
                    <tr key={day}>
                      <td className="whitespace-nowrap p-1.5 text-content-soft">{day}</td>
                      {Array.from({ length: 24 }, (_, h) => {
                        const v = row.get(h);
                        return (
                          <td key={h} className="p-1 text-right tabular-nums text-content">
                            {v !== undefined ? formatIN(v) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
