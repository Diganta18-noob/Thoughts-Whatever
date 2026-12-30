import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIST } from "@/lib/instagram/format";
import type { EvidenceLevel } from "@/lib/instagram/types";

const NAV_TABS = [
  { href: "/admin/instagram", label: "Overview" },
  { href: "/admin/instagram/live", label: "Live" },
  { href: "/admin/instagram/audience", label: "Audience" },
  { href: "/admin/instagram/compare", label: "Compare" },
  { href: "/admin/instagram/advice", label: "What to do" },
  { href: "/admin/instagram/reels", label: "Every reel" },
] as const;

export function EvidenceBadge({ level, count, unit = "reels" }: { level: EvidenceLevel; count?: number; unit?: string }) {
  const styles: Record<EvidenceLevel, string> = {
    weak: "border-rule bg-surface text-content-faint",
    medium: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    strong: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide",
        styles[level],
      )}
    >
      {level} evidence
      {count !== undefined ? ` · ${count} ${unit}` : ""}
    </span>
  );
}

export function FormulaNote({ formula }: { formula: string }) {
  return <span className="mt-1 block font-sans text-xs leading-relaxed text-content-faint">{formula}</span>;
}

export function InstagramHeader({
  activeHref,
  title,
  subtitle,
  readAt,
  ok = true,
  note,
  isLate = false,
}: {
  activeHref: string;
  title: string;
  subtitle: string;
  readAt: number | null;
  ok?: boolean;
  note?: string;
  isLate?: boolean;
}) {
  return (
    <header className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="admin-page-title text-content">{title}</h1>
            <span className="rounded bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
              @thoughts.whatever · IST
            </span>
          </div>
          <p className="mt-1 font-sans text-xs text-content-soft">{subtitle}</p>
        </div>

        <div className="flex flex-col items-end gap-1 text-right font-mono text-xs">
          <div className="inline-flex items-center gap-1.5 text-content-soft">
            {!ok || isLate ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            )}
            <span>Last reading: {formatIST(readAt)}</span>
          </div>
          {!ok && note ? (
            <span className="text-[11px] text-amber-600 dark:text-amber-400">{note}</span>
          ) : isLate ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Reading is late
            </span>
          ) : null}
        </div>
      </div>

      <nav aria-label="Instagram analytics sections" className="ig-tabs -mx-1 flex gap-1 overflow-x-auto border-b border-rule px-1">
        {NAV_TABS.map((tab) => {
          const active = tab.href === activeHref;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 font-sans text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                active
                  ? "border-accent text-content"
                  : "border-transparent text-content-soft hover:border-rule hover:text-content",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export function EmptySnapshot({ message = "Waiting for the first signed reading from Oracle." }: { message?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-rule bg-surface-raised p-8 text-center">
      <p className="font-sans text-sm text-content-soft">{message}</p>
      <p className="mt-1 font-mono text-xs text-content-faint">
        Missing numbers always stay — (dash), never zero.
      </p>
    </div>
  );
}
