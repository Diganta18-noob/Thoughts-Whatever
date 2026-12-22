"use client";

import { useEffect, useRef, useState } from "react";
import { useAdminPolling } from "@/lib/hooks/use-admin-polling";

interface Snapshot {
  asOf: string;
  latest: string | null;
  sessions: number;
  views: number;
  clicks: number;
  opens: number;
  articles: { id: string; title: string; views: number }[];
}

export function AudiencePulse() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [automatic, setAutomatic] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  async function refresh() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/admin/analytics/pulse", {
        cache: "no-store", signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (pending.current === controller) {
        setSnapshot(result);
        setFailed(false);
      }
    } catch {
      if (pending.current === controller) setFailed(true);
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    void refresh();
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, []);
  useAdminPolling(refresh, 60000, automatic);

  return (
    <section className="rounded-card border border-rule bg-surface-raised p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl">Last 5 minutes</h2>
        <div className="flex items-center gap-4 text-xs">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)} />
            Refresh every minute
          </label>
          <button type="button" disabled={busy} onClick={refresh} className="rounded-card border border-rule px-3 py-2">
            {busy ? "Updating…" : "Refresh"}
          </button>
        </div>
      </div>
      {failed && <p role="alert">Update failed. {snapshot && "Showing the previous snapshot."}</p>}
      {snapshot && <>
        <div className="grid gap-6 lg:grid-cols-2">
          <dl className="grid grid-cols-2 gap-4">
            {Object.entries({ "Active sessions": snapshot.sessions, "Page views": snapshot.views,
              "Instagram clicks": snapshot.clicks, "Reference opens": snapshot.opens }).map(([label, count]) => (
              <div key={label}>
                <dt className="text-xs text-content-soft">{label}</dt>
                <dd className="text-3xl tabular-nums">{count.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-3 min-w-0">
            <h3 className="label">Most viewed articles</h3>
            {!snapshot.articles.length && <p className="text-sm text-content-soft">No article views recorded in this window.</p>}
            {snapshot.articles.map(article => (
              <div key={article.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span lang="bn">{article.title}</span><strong>{article.views}</strong>
                </div>
                <div className="mt-1 h-1 rounded bg-rule">
                  <div className="h-full rounded bg-accent" style={{ width: `${100 * article.views / snapshot.articles[0].views}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-content-soft" role="status">
          Snapshot {new Date(snapshot.asOf).toLocaleTimeString()} · Last recorded event {snapshot.latest ? new Date(snapshot.latest).toLocaleString() : "unavailable"}.
          {!snapshot.sessions && " No recent events. Collection may be paused."}
        </p>
      </>}
    </section>
  );
}
