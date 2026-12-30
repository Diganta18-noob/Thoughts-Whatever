"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search as SearchIcon, X, Loader2, CornerDownLeft } from "lucide-react";
import { formatReadingTime } from "@/lib/bengali";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/components/providers/language-provider";
import { Hint } from "@/components/ui/hint";
import {
  KIND_LABEL,
  KIND_PATH,
  MIN_QUERY,
  matchDocs,
  matchPages,
  useSearchIndex,
} from "@/components/search/use-search";

export type { SearchDoc } from "@/components/search/use-search";

import { posthog } from "@/lib/posthog-client";

export function SearchDialog() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const router = useRouter();
  const t = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { docs, indexes, loading, error, load } = useSearchIndex();

  // ⌘K / Ctrl+K, and / when not already typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typingElsewhere =
        e.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA"].includes(e.target.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        void load();
      } else if (e.key === "/" && !typingElsewhere && !open) {
        e.preventDefault();
        setOpen(true);
        void load();
      } else if (e.key === "Escape" && open) {
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, load]);

  useEffect(() => {
    if (open) {
      // Wait a frame so the input exists before focusing it.
      requestAnimationFrame(() => inputRef.current?.focus());
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const results = useMemo(() => matchDocs(indexes, query), [indexes, query]);
  const pages = useMemo(() => matchPages(query), [query]);

  // Pages come first: they match at once, so the highlighted row does not move
  // when the index finishes loading.
  const hrefs = [
    ...pages.map((page) => page.href),
    ...results.map((doc) => `${KIND_PATH[doc.kind]}/${doc.slug}`),
  ];
  const active = Math.min(selected, hrefs.length - 1);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Bengali keyboards use Enter and arrows to choose a word; leave those alone.
    if (e.nativeEvent.isComposing || e.keyCode === 229 || !hrefs.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((active + (e.key === "ArrowDown" ? 1 : -1) + hrefs.length) % hrefs.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      setOpen(false);
      router.push(hrefs[active]);
    }
  };

  const optionProps = (index: number) => ({
    id: `search-option-${index}`,
    role: "option",
    "aria-selected": index === active,
    "data-index": index,
    onClick: () => setOpen(false),
    onMouseMove: () => setSelected(index),
    className: cn(
      "block border-b border-rule/60 px-4 py-3 transition",
      index === active && "bg-accent/10",
    ),
  });

  // Debounced PostHog search event
  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_QUERY) return;

    const timer = setTimeout(() => {
      posthog.capture("search_performed", {
        query: q,
        result_count: results.length,
        language: document.documentElement.dataset.locale || "en",
      });
    }, 600);

    return () => clearTimeout(timer);
  }, [query, results.length]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen(true);
          void load();
        }}
        aria-label={t("header.search")}
        data-print="hide"
        className="group/hint relative grid h-10 w-10 sm:h-11 sm:w-11 min-h-[44px] min-w-[44px] place-items-center rounded-full text-content-soft transition hover:bg-content/5 hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
      >
        <SearchIcon className="h-[1.05rem] w-[1.05rem]" />
        <Hint>{`${t("header.search")} · Ctrl K`}</Hint>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Search"
        >
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-default bg-black/35 backdrop-blur-[2px]"
          />

          <div className="relative w-full max-w-xl animate-fade-up overflow-hidden rounded-sm border border-rule bg-surface-raised shadow-2xl">
            <div className="flex items-center gap-3 border-b border-rule px-4">
              {loading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-content-faint" />
              ) : (
                <SearchIcon className="h-4 w-4 shrink-0 text-content-faint" />
              )}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(0);
                }}
                onKeyDown={onInputKey}
                role="combobox"
                aria-expanded={hrefs.length > 0}
                aria-controls="search-results"
                aria-activedescendant={hrefs.length ? `search-option-${active}` : undefined}
                placeholder="খুঁজুন — লেখক, বিষয়, শিরোনাম…"
                lang="bn"
                aria-label="Search writing"
                className="min-w-0 flex-1 bg-transparent py-4 font-bengali text-[1.0625rem] text-content outline-none placeholder:text-content-faint"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="grid h-7 w-7 place-items-center rounded-full text-content-faint hover:text-content"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div ref={listRef} id="search-results" role="listbox" aria-label="Results" className="max-h-[55vh] overflow-y-auto">
              {pages.map((page, index) => (
                <Link key={page.href} href={page.href} {...optionProps(index)}>
                  <span className="label mr-3 !text-accent">Page</span>
                  <span className="font-serif text-content">{page.labelEn}</span>
                  <span className="ml-2 font-bengali text-sm text-content-faint" lang="bn">
                    {page.labelBn}
                  </span>
                </Link>
              ))}
              {error ? (
                <div role="alert" className="px-4 py-8 text-center text-content-soft">
                  <p>Search could not load. Check your connection and try again.</p>
                  <button type="button" onClick={() => void load()} className="mt-3 min-h-11 rounded-sm border border-accent px-4 py-2 text-accent">Try again</button>
                </div>
              ) : loading ? (
                <p role="status" className="px-4 py-8 text-center text-content-soft">Loading search…</p>
              ) : query.trim().length < MIN_QUERY ? (
                <p className="px-4 py-8 text-center font-bengali-sans text-sm text-content-faint">
                  অন্তত দুটি অক্ষর লিখুন
                </p>
              ) : hrefs.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="font-bengali text-[0.9375rem] text-content-soft">
                    কিছু পাওয়া গেল না
                  </p>
                  <p className="mt-1.5 font-bengali-sans text-xs text-content-faint">
                    বানান একটু অন্যভাবে লিখে দেখুন
                  </p>
                </div>
              ) : (
                <ul role="presentation">
                  {results.map((doc, index) => (
                    <li key={doc.slug} role="presentation">
                      <Link
                        href={`${KIND_PATH[doc.kind]}/${doc.slug}`}
                        {...optionProps(pages.length + index)}
                      >
                        <div className="mb-1 flex items-center gap-2">
                          <span className="label !text-accent">
                            {KIND_LABEL[doc.kind]}
                          </span>
                          <span className="label">
                            {formatReadingTime(doc.readingMinutes)}
                          </span>
                        </div>
                        <p className="font-bengali text-[1.0625rem] leading-snug text-content" lang="bn">
                          {doc.titleBn}
                        </p>
                        {doc.excerptBn && (
                          <p
                            className="mt-1 line-clamp-1 font-bengali text-sm text-content-faint"
                            lang="bn"
                          >
                            {doc.excerptBn}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-rule px-4 py-2">
              <span className="label">↑↓ to move · Enter to open · Esc to close</span>
              {query.trim().length >= MIN_QUERY ? (
                <Link
                  href={`/search?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setOpen(false)}
                  className="label flex items-center gap-1.5 !text-accent"
                >
                  All results <CornerDownLeft className="h-3 w-3" />
                </Link>
              ) : (
                <span className="label">
                  {docs ? `${docs.length} pieces indexed` : "…"}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
