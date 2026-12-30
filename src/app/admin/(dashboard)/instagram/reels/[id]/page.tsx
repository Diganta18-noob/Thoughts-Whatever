import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import {
  formatIN,
  formatIST,
  formatPct,
  formatPct100,
  formatSeconds,
  formatSignedIN,
} from "@/lib/instagram/format";
import {
  FormulaNote,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";
import { ReelTrailChart } from "@/components/admin/instagram/svg-charts";
import { ReelCover } from "@/components/admin/instagram/reel-cover";

export const dynamic = "force-dynamic";

export default async function InstagramReelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const { report, reels } = await getInstagramDashboardData();
  const reel = reels.find((r) => r.id === decodedId);
  if (!reel) notFound();

  const typical = report?.account.typical ?? null;
  const vsTypical =
    reel.views !== null && typical && typical > 0
      ? (reel.views - typical) / typical
      : null;

  return (
    <div className="space-y-8">
      <InstagramHeader
        activeHref="/admin/instagram/reels"
        title="Reel breakdown"
        subtitle={`Published ${formatIST(reel.published)}`}
        readAt={report?.account.read_at ?? null}
        ok={report?.account.ok ?? true}
        note={report?.account.note}
      />

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex gap-4 rounded-lg border border-rule bg-surface-raised p-5 lg:col-span-5">
          <ReelCover src={reel.cover} alt={reel.title} className="h-32 w-24 shrink-0" />
          <div className="min-w-0 space-y-2">
            <h2 className="font-bengali text-lg font-semibold leading-relaxed text-content">
              {reel.title}
            </h2>
            <p className="font-mono text-xs text-content-faint">
              ID: {reel.id} {reel.shortcode ? `· ${reel.shortcode}` : ""}
            </p>
            <div className="flex flex-wrap gap-3 pt-1 font-mono text-xs">
              <a
                href={reel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                Open on Instagram <ExternalLink className="h-3 w-3" />
              </a>
              <Link href="/admin/instagram/reels" className="text-content-soft hover:underline">
                ← All reels
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
          <div className="rounded-lg border border-rule bg-surface-raised p-5">
            <p className="font-mono text-[11px] uppercase text-content-faint">Views</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatIN(reel.views)}
            </p>
            <FormulaNote
              formula={
                vsTypical !== null
                  ? `${vsTypical >= 0 ? "+" : ""}${(vsTypical * 100).toFixed(0)}% vs typical (${formatIN(typical)})`
                  : `Typical reel: ${formatIN(typical)}`
              }
            />
          </div>

          <div className="rounded-lg border border-rule bg-surface-raised p-5">
            <p className="font-mono text-[11px] uppercase text-content-faint">Avg watch time</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatSeconds(reel.avg_seconds)}
            </p>
            <FormulaNote formula={`Skip rate: ${formatPct100(reel.skip_rate)}`} />
          </div>

          <div className="rounded-lg border border-rule bg-surface-raised p-5">
            <p className="font-mono text-[11px] uppercase text-content-faint">Engagement rate</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatPct(reel.engagement_rate)}
            </p>
            <FormulaNote formula="(likes + comments + shares + saves) ÷ views" />
          </div>

          <div className="rounded-lg border border-rule bg-surface-raised p-4 sm:col-span-3">
            <div className="grid grid-cols-2 gap-4 font-mono text-xs sm:grid-cols-6">
              <div>
                <span className="text-content-faint">24h gain</span>
                <p className="mt-0.5 font-semibold text-content">{formatSignedIN(reel.gain24)}</p>
              </div>
              <div>
                <span className="text-content-faint">Reach</span>
                <p className="mt-0.5 font-semibold text-content">{formatIN(reel.reach)}</p>
              </div>
              <div>
                <span className="text-content-faint">Likes</span>
                <p className="mt-0.5 font-semibold text-content">{formatIN(reel.likes)}</p>
              </div>
              <div>
                <span className="text-content-faint">Comments</span>
                <p className="mt-0.5 font-semibold text-content">{formatIN(reel.comments)}</p>
              </div>
              <div>
                <span className="text-content-faint">Shares</span>
                <p className="mt-0.5 font-semibold text-content">{formatIN(reel.shares)}</p>
              </div>
              <div>
                <span className="text-content-faint">Saves</span>
                <p className="mt-0.5 font-semibold text-content">{formatIN(reel.saves)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-rule bg-surface-raised p-6 lg:col-span-8">
          <h2 className="mb-1 font-serif text-lg font-medium text-content">Growth since upload</h2>
          <FormulaNote formula="Stored daily view readings in IST" />
          <div className="mt-4">
            <ReelTrailChart trail={reel.trail} />
          </div>
        </div>

        <div className="rounded-lg border border-rule bg-surface-raised p-6 lg:col-span-4">
          <h2 className="font-serif text-lg font-medium text-content">Linked written piece</h2>
          {reel.piece ? (
            <div className="mt-3 space-y-2">
              <Link
                href={`/admin/pieces/${reel.piece.id}`}
                className="font-bengali block text-base font-medium text-accent hover:underline"
              >
                {reel.piece.titleBn}
              </Link>
              <p className="font-mono text-xs text-content-faint">
                {reel.piece.kind}
                {reel.piece.series ? ` · ${reel.piece.series.titleBn}` : ""}
              </p>
              <Link
                href={`/documentary/${encodeURIComponent(reel.piece.slug)}`}
                className="inline-block font-mono text-xs text-content-soft hover:underline"
              >
                View public page →
              </Link>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <p className="font-sans text-xs text-content-soft">
                No piece on the site has <code className="font-mono">reelUrl</code> matching{" "}
                <code className="font-mono">{reel.shortcode ?? "this reel"}</code>.
              </p>
              <p className="font-mono text-[11px] text-content-faint">
                Matched automatically when you add the Instagram link in the editor.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
