"use client";

import { Bookmark as BookmarkIcon, BookmarkCheck } from "lucide-react";
import toast from "react-hot-toast";
import { useBookmarks } from "@/components/providers/bookmarks-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Hint } from "@/components/ui/hint";
import { cn } from "@/lib/utils";

import { posthog } from "@/lib/posthog-client";

export function BookmarkButton({
  slug,
  kind,
  titleBn,
  withLabel = false,
}: {
  slug: string;
  kind: "RACHANA" | "BLOG" | "DOCUMENTARY";
  titleBn: string;
  withLabel?: boolean;
}) {
  const { has, toggle, ready } = useBookmarks();
  const { t, locale, isBn } = useLanguage();
  const saved = ready && has(slug);
  const label = t(saved ? "piece.saved" : "piece.save");

  return (
    <button
      type="button"
      data-print="hide"
      onClick={() => {
        const nowSaved = toggle({ slug, kind, titleBn });
        posthog.capture("bookmark_clicked", {
          slug,
          content_type: kind,
          action: nowSaved ? "add" : "remove",
        });
        toast(t(nowSaved ? "piece.savedToast" : "piece.removedToast"));
      }}

      aria-pressed={saved}
      aria-label={withLabel ? undefined : label}
      className={cn(
        "group/hint relative inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs transition",
        saved
          ? "border-accent/50 bg-accent/5 text-accent"
          : "border-rule text-content-soft hover:border-content-faint hover:text-content",
      )}
    >
      {saved ? (
        <BookmarkCheck className="h-3.5 w-3.5" />
      ) : (
        <BookmarkIcon className="h-3.5 w-3.5" />
      )}
      {withLabel && (
        <span lang={locale} className={isBn ? "font-bengali-sans" : "font-sans"}>
          {label}
        </span>
      )}
      {!withLabel && <Hint>{label}</Hint>}
    </button>
  );
}
