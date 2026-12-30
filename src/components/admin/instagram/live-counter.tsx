"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, PauseCircle, Radio } from "lucide-react";
import type { InstagramLivePayload } from "@/lib/instagram/types";
import {
  formatIN,
  formatISTTime,
  formatSignedIN,
  truncateGraphemes,
} from "@/lib/instagram/format";
import { FormulaNote } from "./instagram-shell";

const POLL_MS = 10_000;
const STALE_SECONDS = 600;

function formatAgo(readAt: number | null, nowSec: number): string {
  if (readAt === null) return "—";
  const diff = Math.max(0, nowSec - readAt);
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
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

export function LiveCounter({ initial }: { initial: InstagramLivePayload | null }) {
  const [live, setLive] = useState<InstagramLivePayload | null>(initial);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<"offline" | "signin" | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const updatePaused = () => {
      setPaused(document.visibilityState !== "visible" || !navigator.onLine);
    };
    updatePaused();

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
          setProblem(null);
        }
      } catch {
        setProblem("offline");
      } finally {
        inFlight.current = false;
      }
    };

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
  const rising = live.rising.slice(0, 3);
  const maxHour = Math.max(1, ...rising.map((r) => r.hour));
  const maxBucket = Math.max(1, ...live.buckets.map(([, v]) => v ?? 0));

  return (
    <div className="space-y-8">
      {/* Lead: the running total, with its status and the measured gains */}
      <section className="ig-hero overflow-hidden rounded-lg border border-rule bg-surface-raised">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6 font-sans text-xs sm:px-8">
          <div className="flex items-center gap-2" role="status">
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
          <span className="tabular-nums text-content-faint">
            Last reading: {formatAgo(live.read_at, nowSec)} ({formatISTTime(live.read_at)})
          </span>
        </div>

        <div className="px-6 pb-8 pt-8 sm:px-8 sm:pt-10">
          <p className="font-sans text-sm text-content-soft">Total reel views</p>
          <p className="ig-figure mt-3 font-serif font-semibold text-content">
            <Rolling value={live.views} />
          </p>
          <FormulaNote formula={`Across ${formatIN(live.videos)} reels`} />
        </div>

        <dl className="grid divide-y divide-rule border-t border-rule sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { label: "Last 5 minutes", value: live.five, note: "Later reading − earlier reading" },
            { label: "Last hour", value: live.hour, note: "Measured 60-minute gain" },
            {
              label: "Today (IST)",
              value: live.today,
              note: live.since ? `Since ${formatISTTime(live.since)}` : "Since IST midnight",
            },
          ].map((stat) => (
            <div key={stat.label} className="px-6 py-5 sm:px-8">
              <dt className="font-sans text-xs text-content-soft">{stat.label}</dt>
              <dd className="mt-1.5">
                <span className="font-serif text-3xl font-semibold tabular-nums text-content">
                  {formatSignedIN(stat.value)}
                </span>
                <FormulaNote formula={stat.note} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Live Map: Instagram -> 3 fastest reels */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">
          Live flow to the three fastest reels (last hour)
        </h2>
        <FormulaNote formula="Real measured view gains in the last 60 minutes — a thicker line means more views" />

        {rising.length === 0 ? (
          <p className="mt-4 font-sans text-xs text-content-faint">
            No reel gained views in the last hour yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <svg
              viewBox="0 0 700 190"
              className="hidden w-full md:block"
              role="img"
              aria-label="Live map from @thoughts.whatever to the three fastest-growing reels"
            >
              <rect x={16} y={65} width={178} height={60} rx={10} className="fill-surface stroke-accent" strokeWidth={1.5} />
              <text x={105} y={90} textAnchor="middle" className="fill-current font-mono text-[12px] font-semibold text-content">
                @thoughts.whatever
              </text>
              <text x={105} y={109} textAnchor="middle" className="fill-current font-mono text-[11px] text-accent">
                {formatSignedIN(live.hour)} / hr
              </text>

              {rising.map((r, idx) => {
                const cy = 34 + idx * 61;
                const d = `M 194 95 C 262 95, 262 ${cy}, 328 ${cy}`;
                const strokeW = 1.5 + (r.hour / maxHour) * 2;
                return (
                  <g key={r.id}>
                    <path d={d} fill="none" stroke="currentColor" strokeWidth={strokeW} className="text-accent/40" />
                    <rect x={328} y={cy - 23} width={356} height={46} rx={8} className="fill-surface stroke-rule" />
                    <text x={342} y={cy - 4} className="fill-current font-sans text-[12px] font-medium text-content">
                      {truncateGraphemes(r.title, 34)}
                    </text>
                    <text x={342} y={cy + 14} className="fill-current font-mono text-[11px] text-accent">
                      {formatSignedIN(r.hour)} in 1h · {formatIN(r.views)} total
                    </text>
                  </g>
                );
              })}
            </svg>

            <ul className="grid gap-3 sm:grid-cols-3">
              {rising.map((r) => (
                <li key={r.id} className="rounded border border-rule bg-surface p-3.5 text-xs">
                  <Link
                    href={`/admin/instagram/reels/${encodeURIComponent(r.id)}`}
                    className="font-bengali block truncate font-medium text-content hover:text-accent"
                  >
                    {r.title}
                  </Link>
                  <p className="mt-1 font-mono text-[11px] text-content-soft">
                    {formatSignedIN(r.hour)} / 1h · {formatIN(r.views)} total
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rule/50">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.max(4, Math.round((r.hour / maxHour) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 5-minute buckets */}
      <section className="rounded-lg border border-rule bg-surface-raised p-6">
        <h2 className="mb-1 font-serif text-lg font-medium text-content">Last 2 hours (5-minute buckets)</h2>
        <FormulaNote formula="Dashes mean no reading sat close enough to that 5-minute window" />
        <div className="mt-6 flex h-32 items-end gap-1 border-b border-rule">
          {live.buckets.map(([ts, val]) => {
            const h = val !== null ? Math.max(4, Math.round((val / maxBucket) * 124)) : 2;
            return (
              <div
                key={ts}
                title={`${formatISTTime(ts)}: ${formatSignedIN(val)}`}
                className={val !== null ? "flex-1 rounded-t bg-accent/70 transition-colors hover:bg-accent" : "flex-1 rounded-t bg-rule/60"}
                style={{ height: `${h}px` }}
              />
            );
          })}
        </div>
        {live.buckets.length > 1 && (
          <div className="mt-2 flex justify-between font-sans text-xs tabular-nums text-content-faint">
            <span>{formatISTTime(live.buckets[0][0])}</span>
            <span>{formatISTTime(live.buckets[live.buckets.length - 1][0])}</span>
          </div>
        )}
      </section>
    </div>
  );
}
