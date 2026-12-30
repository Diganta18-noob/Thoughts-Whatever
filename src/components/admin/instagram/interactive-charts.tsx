"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { formatHourIST, formatIN } from "@/lib/instagram/format";

type ViewMode = "daily" | "published" | "total";
type RangeDays = 14 | 30 | 0;

export function OverviewTrendChart({
  daily,
  published,
  totals,
}: {
  daily: [string, number][];
  published: [string, number][];
  totals: [string, number | null, number | null, number][];
}) {
  const [mode, setMode] = useState<ViewMode>("daily");
  const [range, setRange] = useState<RangeDays>(30);
  const [picked, setPicked] = useState<number | null>(null);

  const series: [string, number][] =
    mode === "daily"
      ? daily
      : mode === "published"
        ? published
        : totals
            .filter((t): t is [string, number, number | null, number] => t[1] !== null)
            .map(([d, v]) => [d, v]);

  const points = range === 0 || mode === "total" ? series : series.slice(-range);
  const maxVal = Math.max(1, ...points.map(([, v]) => v));
  const width = 640;
  const height = 190;
  const plotH = height - 28;
  const step = points.length > 0 ? (width - 16) / points.length : 1;
  const barW = points.length > 0 ? Math.max(6, Math.floor(step) - 4) : 10;

  const onKey = (e: KeyboardEvent) => {
    if (points.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setPicked((p) => (p === null ? 0 : Math.min(points.length - 1, p + 1)));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPicked((p) => (p === null ? points.length - 1 : Math.max(0, p - 1)));
    }
  };

  const activePoint = picked !== null && points[picked] ? points[picked] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 rounded-md border border-rule bg-surface p-1" role="group" aria-label="Chart mode">
          {(
            [
              ["daily", "Daily views"],
              ["published", "By publish date"],
              ["total", "Running total"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => {
                setMode(key);
                setPicked(null);
              }}
              className={cn(
                "rounded px-2.5 py-1 font-sans text-xs transition-colors",
                mode === key ? "bg-accent text-white" : "text-content-soft hover:text-content",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {mode !== "total" && (
          <div className="flex gap-1 rounded-md border border-rule bg-surface p-1" role="group" aria-label="Date range">
            {([
              [14, "14 days"],
              [30, "30 days"],
              [0, "All"],
            ] as const).map(([days, label]) => (
              <button
                key={days}
                type="button"
                aria-pressed={range === days}
                onClick={() => {
                  setRange(days);
                  setPicked(null);
                }}
                className={cn(
                  "rounded px-2.5 py-1 font-mono text-[11px] transition-colors",
                  range === days ? "bg-accent text-white font-semibold" : "text-content-faint hover:text-content",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {points.length === 0 ? (
        <p className="font-sans text-xs text-content-faint">No finished IST days recorded for this view yet.</p>
      ) : (
        <div
          className="relative"
          tabIndex={0}
          role="img"
          aria-label={`${mode} Instagram views chart across ${points.length} days. Use Left and Right arrow keys to inspect bars.`}
          onKeyDown={onKey}
          onPointerLeave={() => setPicked(null)}
          onBlur={() => setPicked(null)}
        >
          {activePoint && (
            <div className="mb-2 flex items-center justify-between rounded border border-rule bg-surface px-3 py-1.5 font-mono text-xs" role="status">
              <span className="text-content-soft">{activePoint[0]} (IST)</span>
              <span className="font-semibold text-accent">{formatIN(activePoint[1])} views</span>
            </div>
          )}

          <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
            {[0, 0.5, 1].map((part) => (
              <line key={part} x1={0} x2={width} y1={plotH + 6 - part * plotH} y2={plotH + 6 - part * plotH} className="stroke-rule" strokeWidth={1} />
            ))}
            <text x={0} y={1} className="fill-current font-sans text-[10px] text-content-faint">
              {formatIN(maxVal)}
            </text>
            {points.map(([day, val], i) => {
              const h = Math.max(2, Math.round((val / maxVal) * plotH));
              const x = 8 + i * step + (step - barW) / 2;
              const y = plotH + 6 - h;
              const showLabel = points.length <= 10 || i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 6) === 0;
              return (
                <g key={day} onPointerEnter={() => setPicked(i)}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={2}
                    className={cn("transition-colors", picked === null ? "fill-accent/80" : picked === i ? "fill-accent" : "fill-accent/30")}
                  >
                    <title>{`${day}: ${formatIN(val)} views`}</title>
                  </rect>
                  {showLabel && (
                    <text x={x + barW / 2} y={height - 6} textAnchor="middle" className="fill-current font-mono text-[10px] text-content-faint">
                      {day.slice(5)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      <details className="rounded border border-rule bg-surface px-3 py-2 text-xs">
        <summary className="cursor-pointer font-sans text-content-soft">
          View numbers as text ({points.length} days)
        </summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-content-soft sm:grid-cols-4">
          {points.map(([day, val]) => (
            <li key={day} className="flex justify-between">
              <span>{day}</span>
              <span className="text-content">{formatIN(val)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function InteractiveAudienceHourly({
  hourly,
  busiestHours,
}: {
  hourly: Array<{ hour: number; views: number | null; likes: number | null; comments: number | null }>;
  busiestHours: number[];
}) {
  const [mode, setMode] = useState<"views" | "likes">("views");
  const [picked, setPicked] = useState<number | null>(null);

  const known = hourly.map((d) => d[mode]).filter((v): v is number => v !== null);
  const maxVal = Math.max(1, ...known);
  const highlightSet = new Set(busiestHours);
  const width = 640;
  const height = 160;
  const plotH = height - 28;
  const step = (width - 16) / 24;
  const barW = Math.max(8, step - 4);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setPicked((p) => (p === null ? 0 : (p + 1) % 24));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPicked((p) => (p === null ? 23 : (p + 23) % 24));
    }
  };

  const active = picked !== null ? hourly[picked] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-md border border-rule bg-surface p-1" role="group" aria-label="Hourly metric">
          <button
            type="button"
            aria-pressed={mode === "views"}
            onClick={() => setMode("views")}
            className={cn(
              "rounded px-2.5 py-1 font-sans text-xs transition-colors",
              mode === "views" ? "bg-accent text-white" : "text-content-soft hover:text-content",
            )}
          >
            When people watch
          </button>
          <button
            type="button"
            aria-pressed={mode === "likes"}
            onClick={() => setMode("likes")}
            className={cn(
              "rounded px-2.5 py-1 font-sans text-xs transition-colors",
              mode === "likes" ? "bg-accent text-white" : "text-content-soft hover:text-content",
            )}
          >
            When people like
          </button>
        </div>

        {active && (
          <div className="font-mono text-xs text-content-soft" role="status">
            {formatHourIST(active.hour)}: <strong className="text-accent">{formatIN(active[mode])}</strong> avg {mode}
          </div>
        )}
      </div>

      {known.length === 0 ? (
        <p className="font-sans text-xs text-content-faint">
          Waiting for at least one full 24-hour IST cycle.
        </p>
      ) : (
        <div
          tabIndex={0}
          role="img"
          aria-label={`Hourly Instagram ${mode} in IST. Use Left and Right arrow keys to inspect hours.`}
          onKeyDown={onKey}
          onPointerLeave={() => setPicked(null)}
          onBlur={() => setPicked(null)}
        >
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
            {hourly.map((d) => {
              const val = d[mode];
              const x = 8 + d.hour * step + (step - barW) / 2;
              const h = val !== null ? Math.max(2, Math.round((val / maxVal) * plotH)) : 0;
              const y = plotH + 6 - h;
              const isHot = highlightSet.has(d.hour);
              return (
                <g key={d.hour} onPointerEnter={() => setPicked(d.hour)}>
                  {val !== null ? (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={2}
                      className={picked === d.hour || isHot ? "fill-accent" : "fill-content/30 hover:fill-content/60"}
                    >
                      <title>{`${formatHourIST(d.hour)}: ${formatIN(val)} avg ${mode}`}</title>
                    </rect>
                  ) : (
                    <line x1={x} y1={plotH + 6} x2={x + barW} y2={plotH + 6} className="stroke-rule" strokeWidth={2} />
                  )}
                  {d.hour % 3 === 0 && (
                    <text x={x + barW / 2} y={height - 6} textAnchor="middle" className="fill-current font-mono text-[10px] text-content-faint">
                      {d.hour}h
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      <details className="rounded border border-rule bg-surface px-3 py-2 text-xs">
        <summary className="cursor-pointer font-sans text-content-soft">
          View hourly {mode} table
        </summary>
        <ul className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 font-mono text-[11px] text-content-soft sm:grid-cols-6">
          {hourly.map((d) => (
            <li key={d.hour} className="flex justify-between">
              <span>{formatHourIST(d.hour)}</span>
              <span className="text-content">{formatIN(d[mode])}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
