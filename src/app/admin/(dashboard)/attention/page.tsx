"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Timer, Flag, MousePointerClick, ArrowLeft, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardBody, CardHeader, CardTitle, EmptyState, PageHeader, Skeleton, TBody, TD, TH, THead, TR } from "@/components/ui";

type PieceSummary = {
  pieceId: string;
  titleBn: string;
  slug: string;
  kind: string;
  readers: number;
  avgEngagedSec: number;
  medianEngagedSec: number;
  avgDepth: number;
  readThroughRate: number;
};

type Block = { index: number; text: string; avgSec: number; reachPct: number; heat: number };

type PieceReport = {
  piece: { id: string; titleBn: string; slug: string; kind: string };
  readers: number;
  avgEngagedSec: number;
  medianEngagedSec: number;
  readThroughRate: number;
  blocks: Block[];
  biggestDropAt: { index: number; text: string; lostPct: number } | null;
  layoutChanged: boolean;
};

const PERIODS = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "all", label: "All time" },
];

function formatSec(sec: number) {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return s ? `${m}m ${s}s` : `${m}m`;
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Eye; label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardBody className="space-y-1">
        <div className="flex items-center gap-2 text-content-faint">
          <Icon className="h-4 w-4" aria-hidden />
          <span className="font-ui text-xs font-medium uppercase tracking-wide">{label}</span>
        </div>
        <p className="font-ui text-2xl font-semibold tabular-nums text-content">{value}</p>
        <p className="font-ui text-xs text-content-soft">{hint}</p>
      </CardBody>
    </Card>
  );
}

function PeriodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label="Time period" className="inline-flex rounded-card border border-rule bg-surface p-0.5">
      {PERIODS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChange(p.id)}
          aria-pressed={value === p.id}
          className={cn(
            "rounded-[6px] px-3 py-1.5 font-ui text-xs font-medium transition-colors",
            value === p.id ? "bg-accent text-white" : "text-content-soft hover:text-content",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** Background tint for a block: cool when skimmed, warm when read closely. */
function heatStyle(heat: number) {
  const alpha = 0.06 + heat * 0.5;
  return { backgroundColor: `rgb(var(--accent) / ${alpha.toFixed(2)})` };
}

function PieceView({ pieceId, period, onBack }: { pieceId: string; period: string; onBack: () => void }) {
  const [report, setReport] = useState<PieceReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/attention?pieceId=${encodeURIComponent(pieceId)}&period=${period}`)
      .then((r) => r.json())
      .then((d) => setReport(d.ok ? d.report : null))
      .finally(() => setLoading(false));
  }, [pieceId, period]);

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!report) return <EmptyState title="Couldn't load this piece" action={<button onClick={onBack} className="text-accent underline">Back</button>} />;

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-ui text-sm text-content-soft hover:text-content">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All pieces
      </button>
      <h2 lang="bn" className="font-bengali text-2xl font-semibold text-content">{report.piece.titleBn}</h2>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Eye} label="Readers" value={String(report.readers)} hint="Read for at least 3 seconds" />
        <Stat icon={Timer} label="Avg. reading time" value={formatSec(report.avgEngagedSec)} hint={`Median ${formatSec(report.medianEngagedSec)}`} />
        <Stat icon={Flag} label="Read to the end" value={`${report.readThroughRate}%`} hint="Reached the last 10% of the piece" />
        <Stat icon={MousePointerClick} label="Biggest drop-off" value={report.biggestDropAt ? `−${report.biggestDropAt.lostPct}%` : "—"} hint={report.biggestDropAt ? `At block ${report.biggestDropAt.index + 1}` : "Not enough readers yet"} />
      </div>

      {report.layoutChanged && (
        <p className="flex items-start gap-2 rounded-card border border-rule bg-surface px-3 py-2 font-ui text-xs text-content-soft">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          This piece was edited during the period. Visits from before the edit are left out of the paragraph view because their paragraphs no longer line up.
        </p>
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Attention map</CardTitle>
          <div className="flex items-center gap-2 font-ui text-xs text-content-soft">
            <span>Skimmed</span>
            <span className="h-2 w-24 rounded-full" style={{ background: "linear-gradient(90deg, rgb(var(--accent) / .06), rgb(var(--accent) / .56))" }} aria-hidden />
            <span>Read closely</span>
          </div>
        </CardHeader>
        <CardBody>
          {report.readers === 0 ? (
            <EmptyState title="No reading data yet" description="Data starts arriving as soon as readers open this piece on the updated site." />
          ) : (
            <ol className="space-y-1.5">
              {report.blocks.map((b) => (
                <li key={b.index} className="grid grid-cols-[2.5rem_1fr_auto] items-start gap-3 rounded-[6px] px-2 py-2" style={heatStyle(b.heat)}>
                  <span className="font-mono text-xs tabular-nums text-content-faint">{b.index + 1}</span>
                  <span lang="bn" className="font-bengali text-sm leading-relaxed text-content">{b.text || "—"}</span>
                  <span className="text-right font-ui text-xs tabular-nums text-content-soft">
                    <span className="block font-semibold text-content">{formatSec(b.avgSec)}</span>
                    <span className="block">{b.reachPct}% reached</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>

      <p className="font-ui text-xs text-content-faint">
        Time counts only while the tab is visible, the reader has scrolled, tapped or moved in the last 30 seconds, and the paragraph sits in the middle of the screen.
        Bots and your own logged-in browser are not counted.
      </p>
    </div>
  );
}

export default function AttentionPage() {
  const [period, setPeriod] = useState("30d");
  const [data, setData] = useState<{ totals: { readers: number; avgEngagedSec: number; readThroughRate: number; avgDepth: number }; pieces: PieceSummary[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/admin/attention?period=${period}`)
      .then((r) => r.json())
      .then((d) => setData(d.ok ? d : null))
      .finally(() => setLoading(false));
  }, [period]);

  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reader attention"
        subtitle="Where readers slow down, how long they really read, and where they leave"
        actions={<PeriodPicker value={period} onChange={setPeriod} />}
      />

      {selected ? (
        <PieceView pieceId={selected} period={period} onBack={() => setSelected(null)} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : !data || data.pieces.length === 0 ? (
        <EmptyState
          icon={<Timer className="h-8 w-8" />}
          title="No attention data yet"
          description="Reading time is recorded from the moment the updated site is live. Open a piece in a private window to see it appear."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Eye} label="Readers" value={String(data.totals.readers)} hint="Read a piece for 3+ seconds" />
            <Stat icon={Timer} label="Avg. reading time" value={formatSec(data.totals.avgEngagedSec)} hint="Active time, not tab-open time" />
            <Stat icon={Flag} label="Read to the end" value={`${data.totals.readThroughRate}%`} hint="Share of readers who finished" />
            <Stat icon={MousePointerClick} label="Avg. depth" value={`${data.totals.avgDepth}%`} hint="How far down readers got" />
          </div>

          <Card>
            <CardHeader><CardTitle>Pieces</CardTitle></CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full">
                <THead>
                  <TR>
                    <TH>Piece</TH>
                    <TH className="text-right">Readers</TH>
                    <TH className="text-right">Avg. time</TH>
                    <TH className="text-right">Median</TH>
                    <TH className="text-right">Depth</TH>
                    <TH className="text-right">Finished</TH>
                  </TR>
                </THead>
                <TBody>
                  {data.pieces.map((p) => (
                    <TR key={p.pieceId} className="cursor-pointer hover:bg-surface" onClick={() => setSelected(p.pieceId)}>
                      <TD>
                        <button type="button" lang="bn" className="text-left font-bengali text-content hover:text-accent" onClick={() => setSelected(p.pieceId)}>
                          {p.titleBn}
                        </button>
                      </TD>
                      <TD className="text-right tabular-nums">{p.readers}</TD>
                      <TD className="text-right tabular-nums">{formatSec(p.avgEngagedSec)}</TD>
                      <TD className="text-right tabular-nums">{formatSec(p.medianEngagedSec)}</TD>
                      <TD className="text-right tabular-nums">{p.avgDepth}%</TD>
                      <TD className="text-right tabular-nums">{p.readThroughRate}%</TD>
                    </TR>
                  ))}
                </TBody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
