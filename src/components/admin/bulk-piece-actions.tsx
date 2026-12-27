"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui";
import { confirmToast } from "@/lib/confirm-toast";

type Status = "PUBLISHED" | "DRAFT" | "ARCHIVED";
type Result = {
  ok?: boolean;
  error?: string;
  changed?: string[];
  scheduled?: string[];
  failed?: { id: string; titleBn?: string; error: string }[];
};

const ACTIONS: { status: Status; label: string; explain: string }[] = [
  {
    status: "PUBLISHED",
    label: "Publish",
    explain: "They go live on the site now. Any with a future publish date are scheduled instead.",
  },
  { status: "DRAFT", label: "Move to draft", explain: "Published ones leave the site and scheduled ones will not go live." },
  { status: "ARCHIVED", label: "Archive", explain: "Published ones leave the site. Nothing is deleted." },
];

const count = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;

export function BulkPieceActions({
  allIds,
  selected,
  onSelect,
  canPublish,
}: {
  allIds: string[];
  selected: string[];
  onSelect: (ids: string[]) => void;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const allSelected = allIds.length > 0 && selected.length === allIds.length;

  async function apply(status: Status) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/pieces/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected, status }),
      });
      const data = (await res.json()) as Result;
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Nothing was changed. Please try again.");
        return;
      }
      const { changed = [], scheduled = [], failed = [] } = data;
      const done = [
        changed.length && `${count(changed.length)} changed`,
        scheduled.length && `${count(scheduled.length)} scheduled`,
      ].filter(Boolean);
      if (done.length) toast.success(done.join(", "));
      else if (!failed.length) toast("Nothing needed changing.");
      if (failed.length) {
        toast.error(
          `${count(failed.length)} not changed. ${failed.map((f) => `${f.titleBn ?? "Unknown"}: ${f.error}`).join(" ")}`,
          { duration: 12_000 },
        );
      }
      // What failed stays ticked, so it can be tried again.
      onSelect(failed.map((f) => f.id));
      router.refresh();
    } catch {
      toast.error("Network error. Reload to see what was changed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Change several pieces" className="mt-8 flex min-h-8 flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm text-content-soft">
        <input
          type="checkbox"
          checked={allSelected}
          disabled={busy || allIds.length === 0}
          onChange={() => onSelect(allSelected ? [] : allIds)}
          className="h-4 w-4 accent-[var(--accent)]"
        />
        Select all shown
      </label>
      {selected.length > 0 && (
        <>
          <span role="status" className="text-sm text-content">
            {count(selected.length)} selected
          </span>
          {ACTIONS.filter((action) => canPublish || action.status !== "PUBLISHED").map((action) => (
            <Button
              key={action.status}
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() =>
                confirmToast(action.explain, () => apply(action.status), {
                  title: `${action.label}: ${count(selected.length)}?`,
                  confirmLabel: action.label,
                  variant: "warning",
                })
              }
            >
              {action.label}
            </Button>
          ))}
          {busy && <Loader2 className="h-4 w-4 animate-spin text-content-soft" aria-label="Saving" />}
        </>
      )}
    </div>
  );
}
