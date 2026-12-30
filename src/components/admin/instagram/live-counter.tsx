"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { AlertTriangle, PauseCircle, Radio } from "lucide-react";
import type { InstagramLivePayload } from "@/lib/instagram/types";
import {
  formatIN,
  formatISTTime,
  formatPct,
  formatSignedIN,
  truncateGraphemes,
} from "@/lib/instagram/format";
import { FormulaNote } from "./instagram-shell";
import { ReelCover } from "./reel-cover";

const POLL_MS = 10_000;
const STALE_SECONDS = 600;
// Middles of three equal cards with 10px gaps in the 240px map, as percentages.
const LANES = [15.28, 50, 84.72] as const;

function formatAgo(readAt: number | null, nowSec: number): string {
  if (readAt === null) return "—";
  const diff = Math.max(0, nowSec - readAt);
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}

/** Closer dots mean more new views, matching Kahini's live flow spacing. */
function dotSpacing(value: number | null, top: number): number | null {
  if (value === null || value <= 0 || top <= 0) return null;
  const ratio = Math.min(1, value / top);
  return Math.round(28 - ratio * 18); // 10px (fastest) .. 28px (slowest)
}

/** Smoothly rolls from the previous real reading to the new one. Never runs ahead of a reading. */
function Rolling({ value }: { value: number | null }) {
  const [shown, setShown] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    prevRef.current = value;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (start === null || value === null || start === value || reduced) {
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    const begun = performance.now();
    const step = (time: number) => {
      const part = Math.min(1, Math.max(0, (time - begun) / 850));
      setShown(part === 1 ? value : Math.round(start + (value - start) * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{formatIN(shown)}</>;
}

function FlowWires({
  lanes,
  out,
  stopped,
}: {
  lanes: Array<{ key: string; y: number; gap: number | null }>;
  out?: boolean;
  stopped: boolean;
}) {
  return (
    <svg
      className="hidden h-60 w-full lg:block"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {lanes.map((wire) => {
        const from = out ? 50 : wire.y;
        const to = out ? wire.y : 50;
        const d = `M 0 ${from} C 50 ${from}, 50 ${to}, 100 ${to}`;
        return (
          <g key={wire.key}>
            <path d={d} fill="none" stroke="currentColor" strokeWidth={0.9} className="text-accent/35" vectorEffect="non-scaling-stroke" />
            {wire.gap !== null && !stopped && (
              <path
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={3.2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="tw-live-dots text-accent"
                style={
                  {
                    strokeDasharray: `0.1 ${wire.gap}`,
                    "--tw-gap": `${-(wire.gap + 0.1)}px`,
                    animationDuration: `${(wire.gap / 22).toFixed(2)}s`,
                  } as CSSProperties
                }
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function LiveCounter({
  initial,
  covers = {},
}: {
  initial: InstagramLivePayload | null;
  covers?: Record<string, string>;
}) {
  const [live, setLive] = useState<InstagramLivePayload | null>(initial);
  const [nowSec, setNowSec] = useState<number>(initial?.at ?? 0);
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<"offline" | "signin" | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const updatePaused = () => {
      setPaused(document.visibilityState !== "visible" || !navigator.onLine);
    };
    updatePaused();
    setNowSec(Math.floor(Date.now() / 1000));

    const poll = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || inFlight.current) {
        return;
      }
      inFlight.current = true;
      try {
        const res = await fetch("/api/admin/instagram/live", {
          cache: "no-store",
          signal: AbortSignal.timeout(12_000),
        });
        if (res.status === 401) {
          setProblem("signin");
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { ok: boolean; live: InstagramLivePayload | null };
        if (json.ok) {
          setLive(json.live);
          setNowSec(Math.floor(Date.now() / 1000));
          setProblem(null);
        }
      } catch {
        setProblem("offline");
      } finally {
        inFlight.current = false;
      }
    };

    void poll();
    const pollTimer = window.setInterval(poll, POLL_MS);
    const clockTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setNowSec(Math.floor(Date.now() / 1000));
      }
    }, 1000);
    document.addEventListener("visibilitychange", updatePaused);
    window.addEventListener("online", updatePaused);
    window.addEventListener("offline", updatePaused);
    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", updatePaused);
      window.removeEventListener("online", updatePaused);
      window.removeEventListener("offline", updatePaused);
    };
  }, []);

  if (!live) {
    return (
      <div className="rounded-lg border border-dashed border-rule bg-surface-raised p-8 text-center">
        <p className="font-sans text-sm text-content-soft">Waiting for the first live reading from Oracle.</p>
      </div>
    );
  }

  const isLate = !live.ok || (live.read_at !== null && nowSec - live.read_at > STALE_SECONDS);
  const stopped = paused || isLate || problem !== null;
  const rising = live.rising.slice(0, 3);
  const maxHour = Math.max(1, ...rising.map((r) => r.hour));
  const maxBucket = Math.max(1, ...live.buckets.map(([, v]) => v ?? 0));

  const incomingWires = [
    { key: "views", y: LANES[0], gap: dotSpacing(live.five, Math.max(1, live.five ?? 1)) },
    {
      key: "followers",
      y: LANES[1],
      gap: dotSpacing(live.followers_hour ?? null, Math.max(1, live.hour ?? 1)),
    },
    {
      key: "comments",
      y: LANES[2],
      gap: dotSpacing(live.comments_five ?? null, Math.max(1, live.five ?? 1)),
    },
  ];
  const outgoingWires = rising.map((r, idx) => ({
    key: r.id,
    y: LANES[idx] ?? 50,
    gap: dotSpacing(r.hour, maxHour),
  }));

  return (
    <div className="space-y-6">
      <style>{`
        @keyframes twLiveFlow {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: var(--tw-gap); }
        }
        .tw-live-dots {
          animation: twLiveFlow 1.2s linear infinite;
        }
        .tw-live-map-grid {
          display: grid;
          align-items: center;
          gap: 0.5rem;
        }
        @media (min-width: 1024px) {
          .tw-live-map-grid {
            grid-template-columns: minmax(0, 1.05fr) minmax(56px, 0.55fr) auto minmax(56px, 0.55fr) minmax(0, 1.25fr);
            gap: 0;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .tw-live-dots { animation: none; }
        }
      `}</style>

      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-surface-raised px-4 py-3 font-mono text-xs">
        <div className="flex items-center gap-2">
          {paused ? (
            <>
              <PauseCircle className="h-4 w-4 text-content-faint" aria-hidden="true" />
              <span className="text-content-soft">Paused (tab hidden or offline)</span>
            </>
          ) : isLate || problem ? (
            <>
              <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span className="text-amber-600 dark:text-amber-400">
                {problem === "signin"
                  ? "Session expired — sign in again"
                  : problem === "offline"
                    ? "Cannot reach server — retrying"
                    : "Late reading — check Oracle live service"}
              </span>
            </>
          ) : (
            <>
              <Radio className="h-4 w-4 text-emerald-500 motion-safe:animate-pulse" aria-hidden="true" />
              <span className="text-content">Live · updates every 10s while visible</span>
            </>
          )}
        </div>
        <span className="text-content-faint">
          Last reading: {formatAgo(live.read_at, nowSec)} ({formatISTTime(live.read_at)})
        </span>
      </div>

      {/* Live Map (Kahini-inspired 3-column live flow) */}
      <section className="rounded-xl border border-rule bg-surface-raised p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-medium text-content">Live map</h2>
            <p className="font-mono text-[11px] text-content-faint">
              Closer dots mean faster gains
            </p>
          </div>
          <span className="font-mono text-[11px] text-content-faint">
            Top 3 fastest reels in the last hour
          </span>
        </div>

        <div className="tw-live-map-grid">
          {/* Left: 3 live lanes (Views, Followers + Follow rate, Comments + Comment rate) */}
          <ul className="grid gap-2.5 lg:h-60 lg:grid-rows-3">
            <li className="flex items-center justify-between gap-3 rounded-lg border border-accent/35 bg-accent/10 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 font-sans text-sm font-medium text-content">
                  <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                  Views
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-content-soft">last 5 minutes</p>
              </div>
              <strong className="font-mono text-xl font-semibold tabular-nums text-content">
                {stopped ? "Delayed" : live.five === null ? "—" : formatSignedIN(live.five)}
              </strong>
            </li>

            <li className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 font-sans text-sm font-medium text-content">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Followers
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-content-soft">
                  follow rate {formatPct(live.follow_rate, 2)} · today {formatSignedIN(live.followers_today)}
                </p>
              </div>
              <strong className="font-mono text-xl font-semibold tabular-nums text-content">
                {formatIN(live.followers ?? null)}
              </strong>
            </li>

            <li className="flex items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 font-sans text-sm font-medium text-content">
                  <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                  Comments
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-content-soft">
                  comment rate {formatPct(live.comment_rate, 2)} · 5m {formatSignedIN(live.comments_five)}
                </p>
              </div>
              <strong className="font-mono text-xl font-semibold tabular-nums text-content">
                {formatIN(live.comments ?? null)}
              </strong>
            </li>
          </ul>

          {/* Left flow wire */}
          <FlowWires lanes={incomingWires} stopped={stopped} />

          {/* Center Hub */}
          <div className="mx-auto h-6 border-l-2 border-dotted border-accent/60 lg:hidden" aria-hidden="true" />
          <div className="mx-auto flex h-32 w-32 flex-col items-center justify-center rounded-2xl border border-accent/40 bg-surface px-3 text-center shadow-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/50 bg-accent/15 font-serif text-xs font-bold text-accent">
              t.w
            </span>
            <strong className="mt-2 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatSignedIN(live.five)}
            </strong>
            <span className="font-mono text-[11px] text-content-faint">views · 5 min</span>
          </div>

          {/* Right flow wires */}
          <div className="mx-auto h-6 border-l-2 border-dotted border-accent/60 lg:hidden" aria-hidden="true" />
          {rising.length > 0 ? (
            <FlowWires lanes={outgoingWires} out stopped={stopped} />
          ) : (
            <div className="hidden lg:block" />
          )}

          {/* Right: 3 fastest reels */}
          {rising.length === 0 ? (
            <p className="rounded-lg border border-dashed border-rule p-4 text-center font-sans text-xs text-content-faint">
              No new views measured in the last hour.
            </p>
          ) : (
            <ul className="grid gap-2.5 lg:h-60 lg:grid-rows-3">
              {rising.map((r) => (
                <li key={r.id} className="min-h-0 min-w-0">
                  <Link
                    href={`/admin/instagram/reels/${encodeURIComponent(r.id)}`}
                    className="flex h-full items-center justify-between gap-3 rounded-lg border border-rule bg-surface px-3.5 py-2.5 transition-colors hover:border-accent/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ReelCover src={covers[r.id]} alt={r.title} className="h-10 w-8 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bengali truncate text-sm font-medium text-content">
                          {truncateGraphemes(r.title, 28)}
                        </p>
                        <p className="font-mono text-[11px] text-content-faint">
                          last hour · {formatIN(r.views)} total
                        </p>
                      </div>
                    </div>
                    <strong className="shrink-0 font-mono text-lg font-semibold tabular-nums text-content">
                      {formatSignedIN(r.hour)}
                    </strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Hero Total Views Banner (Kahini-style single wide banner) */}
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-rule bg-surface-raised p-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-content-faint">Total reel views</p>
          <p key={live.views} className="mt-1 font-serif text-4xl font-semibold tabular-nums text-content sm:text-5xl">
            <Rolling value={live.views} />
          </p>
          <FormulaNote formula={`@thoughts.whatever · ${formatIN(live.videos)} reels`} />
        </div>

        <dl className="grid grid-cols-3 gap-6 sm:gap-10">
          <div>
            <dt className="font-mono text-xs text-content-faint">Last 5 minutes</dt>
            <dd key={live.five} className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatSignedIN(live.five)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-content-faint">Last hour</dt>
            <dd key={live.hour} className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatSignedIN(live.hour)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-content-faint">
              {live.since ? `Today since ${formatISTTime(live.since)}` : "Today (IST)"}
            </dt>
            <dd key={live.today} className="mt-1 font-mono text-2xl font-semibold tabular-nums text-content">
              {formatSignedIN(live.today)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Live Followers, Follow Rate & Comments */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-rule bg-surface-raised p-5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
                Followers & follow rate
              </p>
              <p key={live.followers} className="mt-1 font-serif text-3xl font-semibold tabular-nums text-content">
                <Rolling value={live.followers ?? null} />
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-xs text-content-faint">Follow rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent">
                {formatPct(live.follow_rate, 2)}
              </p>
            </div>
          </div>
          <FormulaNote formula="followers gained ÷ views gained today (or followers ÷ total views)" />
          <div className="mt-3 flex gap-6 font-mono text-xs text-content-soft">
            <span>Last hour: {formatSignedIN(live.followers_hour)}</span>
            <span>Today: {formatSignedIN(live.followers_today)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-surface-raised p-5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-content-faint">
                Live comments & comment rate
              </p>
              <p key={live.comments} className="mt-1 font-serif text-3xl font-semibold tabular-nums text-content">
                <Rolling value={live.comments ?? null} />
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-xs text-content-faint">Comment rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent">
                {formatPct(live.comment_rate, 2)}
              </p>
            </div>
          </div>
          <FormulaNote formula="comments gained ÷ views gained today (or comments ÷ total views)" />
          <div className="mt-3 flex flex-wrap gap-6 font-mono text-xs text-content-soft">
            <span>5 min: {formatSignedIN(live.comments_five)}</span>
            <span>1 hour: {formatSignedIN(live.comments_hour)}</span>
            <span>Today: {formatSignedIN(live.comments_today)}</span>
          </div>
        </div>
      </section>

      {/* 5-minute buckets */}
      <section className="rounded-xl border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">Views arriving (last 2 hours)</h2>
        <FormulaNote formula="New views in each 5 minutes; dashes mean no reading sat close enough to that window" />
        <div className="mt-4 flex h-24 items-end gap-1">
          {live.buckets.map(([ts, val]) => {
            const h = val !== null ? Math.max(4, Math.round((val / maxBucket) * 88)) : 2;
            return (
              <div
                key={ts}
                title={`${formatISTTime(ts)}: ${formatSignedIN(val)}`}
                className={val !== null ? "flex-1 rounded-t bg-accent/80" : "flex-1 rounded-t bg-rule/60"}
                style={{ height: `${h}px` }}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
