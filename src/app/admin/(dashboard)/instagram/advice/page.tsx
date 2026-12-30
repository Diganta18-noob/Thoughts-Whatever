import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import {
  EmptySnapshot,
  EvidenceBadge,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";

export const dynamic = "force-dynamic";

export default async function InstagramAdvicePage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { report } = await getInstagramDashboardData();

  if (!report) {
    return (
      <div className="space-y-6">
        <InstagramHeader
          activeHref="/admin/instagram/advice"
          title="What to do"
          subtitle="At most five suggestions from fixed rules, each with its evidence and disproof condition."
          readAt={null}
        />
        <EmptySnapshot />
      </div>
    );
  }

  const items = report.recommendations.slice(0, 5);

  return (
    <div className="space-y-8">
      <InstagramHeader
        activeHref="/admin/instagram/advice"
        title="What to do"
        subtitle="At most five suggestions from fixed rules. A rule stays silent until there are enough reels to support it."
        readAt={report.account.read_at}
        ok={report.account.ok}
        note={report.account.note}
      />

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-rule bg-surface-raised p-8 text-center">
          <p className="font-sans text-sm text-content-soft">
            No strong pattern stands out yet across the current rules.
          </p>
          <p className="mt-1 font-mono text-xs text-content-faint">
            Rules require at least 5–20 qualifying reels before recommending a change.
          </p>
        </div>
      ) : (
        <ol className="space-y-4">
          {items.map((item, idx) => (
            <li key={item.title} className="rounded-lg border border-rule bg-surface-raised p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-content-faint">0{idx + 1}</span>
                  <h2 className="font-serif text-lg font-semibold text-content">{item.title}</h2>
                </div>
                <EvidenceBadge level={item.evidence} count={item.n} />
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div>
                  <p className="font-mono text-[11px] uppercase text-content-faint">Evidence</p>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-content-soft">{item.why}</p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase text-content-faint">Action</p>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-content">{item.action}</p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase text-content-faint">What would prove this wrong</p>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-content-soft">{item.disprove}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
