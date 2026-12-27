"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Loader2, Plus, X, ExternalLink, Mic, Music2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { Prose } from "@/components/reader/prose";
import { bengaliSlug, countBengaliWords, readingMinutes, toBengaliNumber } from "@/lib/bengali";
import { deriveExcerpt } from "@/lib/markdown";
import { KIND_META, piecePath, type PieceKindKey } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/components/providers/language-provider";
import { ImageUpload } from "@/components/admin/image-upload";
import { MediaPicker } from "@/components/admin/media-picker";
import { AudioTranscribe } from "@/components/admin/audio-transcribe";
import { PieceSourcesEditor } from "./piece-editor/piece-sources-editor";
import { PieceTimelineEditor } from "./piece-editor/piece-timeline-editor";
import { Button } from "@/components/ui";
import { useEditorRecovery } from "@/lib/hooks/use-editor-recovery";
import { isEditorRecovery } from "@/lib/admin-piece-recovery";
import { buildPiecePayload } from "@/lib/piece-payload";


/**
 * The editor.
 *
 * Manual server saves, with a browser-local safety copy for unsaved work.
 * Recovery never changes the live site; the publisher must explicitly save.
 *
 * The preview is the real reading component — `Prose` — not a lookalike. Bengali
 * conjuncts, verse blocks, and drop caps are exactly where the typography can
 * go wrong, so the preview has to be the same code that renders the page.
 */

export type EditorOption = { id: string; labelBn: string; labelEn?: string | null };
export type EditorTag = EditorOption & { kind: "FORM" | "THEME" | "ERA" | "TOPIC" };

export type EditorSource = { label: string; url: string; note: string };
export type EditorTimeline = { year: string; labelBn: string; descBn: string };

export type EditorPiece = {
  id: string;
  kind: PieceKindKey;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  slug: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  dekBn: string;
  bodyBn: string;
  excerptBn: string;
  coverImage: string;
  coverImageWidth?: number | null;
  coverImageHeight?: number | null;
  thumbnailImage?: string;
  reelUrl: string;
  videoUrl: string;
  audioUrl: string;
  audioSec: string;
  featured: boolean;
  seoDescription: string;
  ogImage: string;
  publishedAt: string; // value for <input type="datetime-local">
  seriesId: string;
  seriesOrder: string;
  authorIds: string[];
  tagIds: string[];
  sources: EditorSource[];
  timeline: EditorTimeline[];
};

export const EMPTY_PIECE: EditorPiece = {
  id: "",
  kind: "RACHANA",
  status: "DRAFT",
  slug: "",
  titleBn: "",
  titleEn: "",
  subtitleBn: "",
  dekBn: "",
  bodyBn: "",
  excerptBn: "",
  coverImage: "",
  thumbnailImage: "",
  reelUrl: "",
  videoUrl: "",
  audioUrl: "",
  audioSec: "",
  featured: false,
  seoDescription: "",
  ogImage: "",
  publishedAt: "",
  seriesId: "",
  seriesOrder: "",
  authorIds: [],
  tagIds: [],
  sources: [],
  timeline: [],
};

const TAG_GROUPS: { kind: EditorTag["kind"]; labelEn: string; labelBn: string }[] = [
  { kind: "FORM", labelEn: "Form", labelBn: "রূপ" },
  { kind: "THEME", labelEn: "Theme", labelBn: "বিষয়" },
  { kind: "ERA", labelEn: "Era", labelBn: "কাল" },
  { kind: "TOPIC", labelEn: "Topic", labelBn: "অন্যান্য" },
];

/**
 * `<input type="datetime-local">` holds local wall-clock time with no zone, so
 * the conversion has to happen in the browser — done on the server it would
 * render in the server's zone, which is UTC on every host worth using and an
 * hour or five off from the person actually typing.
 *
 * Which is why this runs in a mount effect rather than during render: the field
 * starts empty on both sides, so there is nothing to mismatch on hydration.
 */
function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/* ─── small building blocks ─────────────────────────────── */

function Field({
  labelEn,
  hintBn,
  error,
  children,
}: {
  labelEn: string;
  hintBn?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="label" lang="en">
        {labelEn}
      </span>
      <div className="mt-1.5">{children}</div>
      {hintBn && !error && (
        <p className="mt-1 font-bengali text-xs text-content-faint" lang="bn">
          {hintBn}
        </p>
      )}
      {error && (
        <p className="mt-1 font-bengali text-xs text-accent" lang="bn">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-sm border border-rule bg-surface px-3 py-2 font-bengali text-[0.9375rem] text-content outline-none transition-colors placeholder:text-content-faint focus:border-accent";
const monoInputClass =
  "w-full rounded-sm border border-rule bg-surface px-3 py-2 font-mono text-[0.8125rem] text-content outline-none transition-colors placeholder:text-content-faint focus:border-accent";

function Toggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-sm border px-2.5 py-1 font-bengali text-[0.875rem] transition",
        active
          ? "border-accent/50 bg-accent/10 text-accent"
          : "border-rule text-content-soft hover:text-content",
      )}
    >
      {children}
    </button>
  );
}

function Panel({
  labelEn,
  children,
}: {
  labelEn: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-rule bg-surface-raised p-5">
      <h2 className="label" lang="en">
        {labelEn}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/**
 * A panel that can be folded away. It starts open only if something is in it,
 * and opens by itself when it gains content (a restored draft, say) or an
 * error, so a rejected save never points at a field nobody can see.
 */
function CollapsiblePanel({
  labelEn,
  filled,
  errors,
  children,
}: {
  labelEn: string;
  filled: boolean;
  /** Messages from the last save for fields inside this panel. */
  errors: string[];
  children: React.ReactNode;
}) {
  const id = useId();
  const failing = errors.length > 0;
  const [seen, setSeen] = useState({ filled, failing });
  const [open, setOpen] = useState(filled || failing);
  if (seen.filled !== filled || seen.failing !== failing) {
    setSeen({ filled, failing });
    // Only something new opens it. Emptying the last field, or clearing old
    // errors before a save, leaves the panel as the writer had it.
    if ((filled && !seen.filled) || (failing && !seen.failing)) setOpen(true);
  }

  return (
    <section className="rounded-card border border-rule bg-surface-raised p-5">
      <h2 className="label" lang="en">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          {labelEn}
          <ChevronDown aria-hidden className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
        </button>
      </h2>
      <div id={id} hidden={!open} className="mt-4 space-y-4">
        {failing && (
          <p role="alert" className="font-bengali text-xs text-accent" lang="bn">
            {[...new Set(errors)].join(" · ")}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

/** Errors for list rows arrive as `sources.0.label`. */
function errorsUnder(errors: Record<string, string>, field: string) {
  return Object.keys(errors)
    .filter((key) => key === field || key.startsWith(`${field}.`))
    .map((key) => errors[key]);
}

/* ─── the editor ────────────────────────────────────────── */

export function PieceEditor({
  recoveryOwner,
  initial,
  publishedAtIso,
  authors,
  tags,
  series,
}: {
  recoveryOwner: string;
  initial: EditorPiece;
  publishedAtIso?: string | null;
  authors: (EditorOption & { era?: string | null })[];
  tags: EditorTag[];
  series: EditorOption[];
}) {
  const router = useRouter();
  const t = useTranslation();
  const isNew = !initial?.id;
  const safeInitial: EditorPiece = useMemo(() => ({
    ...EMPTY_PIECE,
    ...(initial || {}),
    slug: initial?.slug ?? "",
    titleBn: initial?.titleBn ?? "",
    titleEn: initial?.titleEn ?? "",
    subtitleBn: initial?.subtitleBn ?? "",
    dekBn: initial?.dekBn ?? "",
    bodyBn: initial?.bodyBn ?? "",
    excerptBn: initial?.excerptBn ?? "",
    coverImage: initial?.coverImage ?? "",
    coverImageWidth: (initial as any)?.coverImageWidth ?? null,
    coverImageHeight: (initial as any)?.coverImageHeight ?? null,
    thumbnailImage: (initial as any)?.thumbnailImage ?? "",
    reelUrl: initial?.reelUrl ?? "",
    videoUrl: initial?.videoUrl ?? "",
    audioUrl: initial?.audioUrl ?? "",
    audioSec: initial?.audioSec ?? "",
    seoDescription: initial?.seoDescription ?? "",
    ogImage: initial?.ogImage ?? "",
    publishedAt: initial?.publishedAt ?? "",
    seriesId: initial?.seriesId ?? "",
    seriesOrder: initial?.seriesOrder ?? "",
    authorIds: initial?.authorIds ?? [],
    tagIds: initial?.tagIds ?? [],
    sources: initial?.sources ?? [],
    timeline: initial?.timeline ?? [],
  }), [initial]);

  const [form, setForm] = useState<EditorPiece>(safeInitial);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [showTranscriber, setShowTranscriber] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [audioPickerOpen, setAudioPickerOpen] = useState(false);
  const recoveryKey = `tw:editor:v1:${recoveryOwner}:${initial.id || "new"}`;
  const recovery = useEditorRecovery(recoveryKey, form, dirty, (value): value is EditorPiece =>
    isEditorRecovery(value) && value.id === initial.id);
  const currentForm = useRef(form);
  currentForm.current = form;
  const createdId = useRef<string | null>(null);

  const handleSharePreview = async () => {
    if (!form.id) {
      toast.error("Please save the piece once before generating a preview link.");
      return;
    }
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/admin/pieces/${form.id}/preview`, { method: "POST" });
      const data = await res.json();
      if (data.ok && data.previewUrl) {
        window.open(data.previewUrl, "_blank");
        toast.success("Staging preview link opened in new tab!");
      } else {
        toast.error("Failed to generate preview link");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleTranscriptionComplete = (text: string, audioUrl?: string) => {
    setForm((prev) => ({
      ...prev,
      bodyBn: prev.bodyBn ? `${prev.bodyBn}\n\n${text}` : text,
      audioUrl: audioUrl || prev.audioUrl,
    }));
    setDirty(true);
    toast.success("Audio transcribed successfully! Text appended to body.");
  };

  // The slug follows the title only until the publisher edits it, and never on
  // an existing piece — a live URL must not change because a typo was fixed.
  const slugTouched = useRef(!isNew || !initial.slug);

  function set<K extends keyof EditorPiece>(key: K, value: EditorPiece[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function setTitle(value: string) {
    setForm((prev) => ({
      ...prev,
      titleBn: value,
      slug: slugTouched.current ? prev.slug : bengaliSlug(value),
    }));
    setDirty(true);
  }

  function toggleIn(key: "authorIds" | "tagIds", id: string) {
    setForm((prev) => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
      };
    });
    setDirty(true);
  }

  // Fill the date field once, in the browser's zone, without marking the form
  // dirty — showing "unsaved changes" on a page nobody has typed into yet
  // teaches the publisher to ignore the warning.
  useEffect(() => {
    if (!publishedAtIso) return;
    const local = toLocalInputValue(publishedAtIso);
    setForm((prev) => (prev.publishedAt ? prev : { ...prev, publishedAt: local }));
  }, [publishedAtIso]);

  const words = useMemo(() => countBengaliWords(form.bodyBn), [form.bodyBn]);
  const minutes = useMemo(() => readingMinutes(form.bodyBn), [form.bodyBn]);
  const autoExcerpt = useMemo(() => deriveExcerpt(form.bodyBn), [form.bodyBn]);

  // Leaving with unsaved work is the one loss this editor can actually cause.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const warnLink = (e: MouseEvent) => {
      const link = (e.target as Element)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (link.pathname === window.location.pathname && link.search === window.location.search) return;
      if (!window.confirm("You have unsaved changes. Leave the editor?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", warnLink, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", warnLink, true); };
  }, [dirty]);

  async function save(overrideStatus?: EditorPiece["status"]) {
    if (busy || recovery.recovered) return;
    const submitted = JSON.stringify(form);
    setBusy(true);
    setErrors({});

    const status = overrideStatus ?? form.status;

    const payload = buildPiecePayload(form, status);

    try {
      const res = await fetch(
        form.id || createdId.current ? `/api/admin/pieces/${form.id || createdId.current}` : "/api/admin/pieces",
        {
          method: form.id || createdId.current ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        id?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        toast.error(data.error || "Failed to save piece. Please check required fields.");
        setBusy(false);
        return;
      }

      const unchanged = JSON.stringify(currentForm.current) === submitted;
      if (isNew && data.id) createdId.current = data.id;
      if (unchanged) {
        recovery.commit();
        setDirty(false);
        setForm((prev) => ({ ...prev, status }));
      }

      if (status === "PUBLISHED") {
        toast.success("Piece published successfully!");
      } else if (status === "ARCHIVED") {
        toast.success("Piece archived and removed from public view.");
      } else {
        toast.success("Draft saved successfully.");
      }

      if (isNew && createdId.current && unchanged) {
        router.replace(`/admin/pieces/${createdId.current}`);
      } else if (!unchanged) {
        toast("Saved submitted version. Newer edits are still unsaved.");
      } else {
        router.refresh();
      }
    } catch {
      toast.error("Network error. Could not connect to server.");
    }
    setBusy(false);
  }

  // ⌘S / Ctrl+S saves, because the muscle memory exists and the browser's own
  // Save Page dialog is never what was wanted here.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, busy, recovery.recovered]);

  const isDocumentary = form.kind === "DOCUMENTARY";

  return (
    <div>
      {/* ─── header ─────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="label" lang="en">
            {isNew ? "New piece" : `Editing · ${KIND_META[form.kind].labelEn}`}
          </span>
          <h1
            className="admin-page-title mt-2 font-bengali text-content"
          >
            {form.titleBn || t("admin.editor.untitled")}
          </h1>
          <p className="mt-1 font-mono text-[0.6875rem] text-content-faint">
            {t("admin.editor.words", { count: words })} · {t("admin.editor.readTime", { count: minutes })}
            {words > 0 && words < 800 && (
              <span lang="en" className="ml-2 text-accent">Under 800 words</span>
            )}
            {form.status === "PUBLISHED" && form.slug && (
              <>
                {" · "}
                <Link
                  href={piecePath(form.kind, form.slug)}
                  target="_blank"
                  className="inline-flex items-center gap-1 transition hover:text-accent"
                >
                  live <ExternalLink className="h-3 w-3" />
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && form.id && (
            <>
              <Link
                href={`/admin/pieces/${form.id}/history`}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rule px-3 py-2 font-ui text-sm text-content-soft transition hover:text-accent"
                title="View revision history and compare versions"
              >
                History
              </Link>

              <Button variant="secondary"
                onClick={handleSharePreview}
                disabled={previewLoading}
                className="font-ui hover:text-accent"
                title="Open temporary staging preview for review"
              >
                {previewLoading ? "Generating..." : "Staging Preview"}
              </Button>
            </>
          )}

          <Button variant="secondary"
            onClick={() => setShowPreview((v) => !v)}
            className="font-ui"
            lang="en"
          >
            {showPreview ? "Hide preview" : "Show preview"}
          </Button>

          <Button variant="primary"
            onClick={() => void save()}
            disabled={busy || Boolean(recovery.recovered)}
            className="text-[0.9375rem]"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {form.status === "PUBLISHED"
              ? t("admin.editor.update")
              : form.status === "ARCHIVED"
              ? "Save Archived"
              : t("admin.editor.saveDraft")}
          </Button>
        </div>
      </div>

      <p role="status" className="mt-3 text-xs text-content-soft">
        {dirty ? "Unsaved changes" : "No unsaved changes"}
        {dirty && recovery.savedAt ? " · Recovery copy saved in this browser" : ""}
      </p>
      {recovery.error && <p role="alert" className="mt-2 text-sm text-accent">{recovery.error}</p>}
      {recovery.recovered && (
        <section aria-label="Recover unsaved writing" className="mt-4 rounded-sm border border-accent/40 bg-accent/5 p-4">
          <h2 className="font-medium text-content">Unsaved writing found</h2>
          <p className="mt-1 text-sm text-content-soft">
            A recovery copy from {new Date(recovery.recovered.savedAt).toLocaleString()} is available on this browser.
            Restore it to continue, or discard it to keep the server version. Restoring does not publish it.
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={() => {
              const draft = recovery.restore();
              if (draft) { setForm(draft); setDirty(true); slugTouched.current = true; }
            }}>Restore writing</Button>
            <Button variant="secondary" onClick={recovery.discard}>Discard recovery copy</Button>
          </div>
        </section>
      )}
      <p className="mt-2 text-xs text-content-faint">Recovery stays on this browser for your account. Use Save to store work on the server.</p>
      <fieldset disabled={busy || Boolean(recovery.recovered)} className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ─── main column ──────────────────────────────── */}
        <div className="space-y-6">
          <Field labelEn="Title (Bengali)" error={errors.titleBn}>
            <input
              value={form.titleBn}
              onChange={(e) => setTitle(e.target.value)}
              lang="bn"
              className={cn(inputClass, "text-[1.125rem]")}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              labelEn="Slug"
              hintBn={t("admin.editor.slugHint")}
              error={errors.slug}
            >
              <input
                value={form.slug}
                onChange={(e) => {
                  slugTouched.current = true;
                  set("slug", e.target.value.trim());
                }}
                className={monoInputClass}
              />
            </Field>

            <Field labelEn="Title (English, optional)" error={errors.titleEn}>
              <input
                value={form.titleEn}
                onChange={(e) => set("titleEn", e.target.value)}
                lang="en"
                className={inputClass}
              />
            </Field>
          </div>

          <Field labelEn="Subtitle" error={errors.subtitleBn}>
            <input
              value={form.subtitleBn}
              onChange={(e) => set("subtitleBn", e.target.value)}
              lang="bn"
              className={inputClass}
            />
          </Field>

          <Field
            labelEn="Standfirst"
            hintBn={t("admin.editor.standfirstHint")}
            error={errors.dekBn}
          >
            <textarea
              value={form.dekBn}
              onChange={(e) => set("dekBn", e.target.value)}
              rows={2}
              lang="bn"
              className={cn(inputClass, "resize-y leading-relaxed")}
            />
          </Field>

          <Field
            labelEn="Body (Markdown)"
            hintBn={t("admin.editor.bodyHint")}
            error={errors.bodyBn}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-content-faint">
                Supports mixed Bengali-English Markdown content
              </span>
              <Button variant="secondary" size="sm"
                onClick={() => setShowTranscriber(!showTranscriber)}
                className="border-accent/30 text-accent"
              >
                <Mic className="h-3.5 w-3.5" />
                {showTranscriber ? "Hide transcription" : "Transcribe audio"}
              </Button>
            </div>

            {showTranscriber && (
              <div className="mb-4">
                <AudioTranscribe
                  onTranscriptionComplete={handleTranscriptionComplete}
                  storeAudio={true}
                />
              </div>
            )}
            <textarea
              value={form.bodyBn}
              onChange={(e) => set("bodyBn", e.target.value)}
              rows={26}
              lang="bn"
              spellCheck={false}
              className={cn(
                inputClass,
                "resize-y font-bengali text-bengali-base leading-[1.9]",
              )}
            />
          </Field>

          {showPreview && (form.bodyBn || "").trim() && (
            <div>
              <span className="label" lang="en">
                Preview
              </span>
              <div className="mt-3 border border-rule p-5 sm:p-7">
                <Prose body={form.bodyBn} dropCap />
              </div>
            </div>
          )}

          {/* ─── sources ────────────────────────────────── */}
          <CollapsiblePanel
            labelEn={isDocumentary ? t("admin.editor.sourcesDocumentary") : t("admin.editor.sourcesOptional")}
            filled={form.sources.length > 0}
            errors={errorsUnder(errors, "sources")}
          >
            {!isDocumentary && (
              <p className="text-xs text-content-faint">
                {t("admin.editor.sourcesHint")}
              </p>
            )}
            <PieceSourcesEditor
              sources={form.sources}
              onChange={(next) => set("sources", next)}
              monoInputClass={monoInputClass}
              inputClass={inputClass}
              t={t}
            />
          </CollapsiblePanel>

          {/* ─── timeline ───────────────────────────────── */}
          <CollapsiblePanel
            labelEn={t("admin.editor.timeline")}
            filled={form.timeline.length > 0}
            errors={errorsUnder(errors, "timeline")}
          >
            <p className="text-xs text-content-faint">
              {t("admin.editor.timelineHint")}
            </p>
            <PieceTimelineEditor
              timeline={form.timeline}
              onChange={(next) => set("timeline", next)}
              inputClass={inputClass}
              t={t}
            />
          </CollapsiblePanel>
        </div>


        {/* ─── sidebar ──────────────────────────────────── */}
        <div className="space-y-6">
          <Panel labelEn="Publishing">
            <Field labelEn="Kind">
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(KIND_META) as PieceKindKey[]).map((kind) => (
                  <Toggle
                    key={kind}
                    active={form.kind === kind}
                    onClick={() => set("kind", kind)}
                  >
                    {KIND_META[kind].labelBn}
                  </Toggle>
                ))}
              </div>
            </Field>

            <Field labelEn="Status">
              <div className="flex flex-wrap gap-1.5">
                {(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((status) => (
                  <Toggle
                    key={status}
                    active={form.status === status}
                    onClick={() => set("status", status)}
                  >
                    {status === "DRAFT"
                      ? t("admin.editor.statusDraft")
                      : status === "PUBLISHED"
                        ? t("admin.editor.statusPublished")
                        : t("admin.editor.statusArchived")}
                  </Toggle>
                ))}
              </div>
            </Field>

            <Field
              labelEn="Publish date"
              hintBn={t("admin.editor.publishDateHint")}
            >
              <input
                type="datetime-local"
                value={form.publishedAt}
                onChange={(e) => set("publishedAt", e.target.value)}
                className={monoInputClass}
              />
            </Field>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => set("featured", e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[0.9375rem] text-content-soft">
                {t("admin.editor.featureOnHome")}
              </span>
            </label>
          </Panel>

          <Panel labelEn="Media">
            <Field
              labelEn="Reel URL"
              hintBn={t("admin.editor.reelUrlHint")}
              error={errors.reelUrl}
            >
              <input
                value={form.reelUrl}
                onChange={(e) => set("reelUrl", e.target.value)}
                placeholder="https://www.instagram.com/reel/…"
                className={monoInputClass}
              />
            </Field>

            <Field labelEn="Video URL" error={errors.videoUrl}>
              <input
                value={form.videoUrl}
                onChange={(e) => set("videoUrl", e.target.value)}
                placeholder="https://www.youtube.com/watch?v=…"
                className={monoInputClass}
              />
            </Field>

            <ImageUpload
              value={form.coverImage}
              onChange={(url, meta) => {
                set("coverImage", url);
                if (meta?.width) set("coverImageWidth", meta.width);
                if (meta?.height) set("coverImageHeight", meta.height);
              }}
              label="Cover Image (9:16)"
              folder="covers"
            />

            <div>
              <ImageUpload
                value={form.thumbnailImage ?? ""}
                onChange={(url) => set("thumbnailImage", url)}
                label="Thumbnail (16:9)"
                folder="thumbnails"
                aspectRatio={16 / 9}
              />
              <p className="mt-1 font-mono text-[0.6875rem] text-content-faint">
                Recommended: 1920×1080px (16:9). If not set, the cover poster will be used in card slots.
              </p>
            </div>

            <div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_90px]">
                <Field
                  labelEn="Narration (audio)"
                  hintBn={t("admin.editor.narrationHint")}
                  error={errors.audioUrl}
                >
                  <input
                    value={form.audioUrl}
                    onChange={(e) => set("audioUrl", e.target.value)}
                    placeholder="/audio/….mp3"
                    className={monoInputClass}
                  />
                </Field>
                <Field labelEn="Seconds" error={errors.audioSec}>
                  <input
                    value={form.audioSec}
                    onChange={(e) => set("audioSec", e.target.value)}
                    inputMode="numeric"
                    className={monoInputClass}
                  />
                </Field>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setAudioPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline font-sans"
                >
                  <Music2 className="h-3 w-3" />
                  Choose audio from Media Library
                </button>
                {form.audioUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      set("audioUrl", "");
                      set("audioSec", "");
                    }}
                    className="text-xs text-danger/80 hover:text-danger"
                  >
                    Clear Audio
                  </button>
                )}
              </div>
              {audioPickerOpen && (
                <MediaPicker
                  type="audio"
                  title="Choose Narration Audio"
                  onClose={() => setAudioPickerOpen(false)}
                  onSelect={(asset) => {
                    set("audioUrl", asset.url);
                    if (asset.metadata?.duration) {
                      set("audioSec", String(Math.round(asset.metadata.duration)));
                    }
                  }}
                />
              )}
            </div>
          </Panel>

          <Panel labelEn={t("admin.editor.aboutWhom")}>
            {authors.length === 0 ? (
              <p className="text-xs text-content-faint">
                {t("admin.editor.noAuthorsYet")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {authors.map((author) => (
                  <Toggle
                    key={author.id}
                    active={form.authorIds.includes(author.id)}
                    onClick={() => toggleIn("authorIds", author.id)}
                  >
                    {author.labelBn}
                  </Toggle>
                ))}
              </div>
            )}
          </Panel>

          <Panel labelEn="Tags">
            {TAG_GROUPS.map((group) => {
              const groupTags = tags.filter((tag) => tag.kind === group.kind);
              if (groupTags.length === 0) return null;
              return (
                <div key={group.kind}>
                  <span className="font-ui text-[0.625rem] text-content-faint font-medium">
                    {group.labelEn}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {groupTags.map((tag) => (
                      <Toggle
                        key={tag.id}
                        active={form.tagIds.includes(tag.id)}
                        onClick={() => toggleIn("tagIds", tag.id)}
                      >
                        {tag.labelBn}
                      </Toggle>
                    ))}
                  </div>
                </div>
              );
            })}
            {tags.length === 0 && (
              <p className="text-xs text-content-faint">
                {t("admin.editor.noTagsYet")}
              </p>
            )}
          </Panel>

          <Panel labelEn={t("admin.editor.series")}>
            <Field labelEn="Series">
              <select
                value={form.seriesId}
                onChange={(e) => set("seriesId", e.target.value)}
                className={inputClass}
                lang="bn"
              >
                <option value="">{t("admin.editor.noSeries")}</option>
                {series.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.labelBn}
                  </option>
                ))}
              </select>
            </Field>

            {form.seriesId && (
              <Field
                labelEn="Order"
                hintBn={t("admin.editor.orderHint")}
                error={errors.seriesOrder}
              >
                <input
                  value={form.seriesOrder}
                  onChange={(e) => set("seriesOrder", e.target.value)}
                  inputMode="numeric"
                  className={monoInputClass}
                />
              </Field>
            )}
          </Panel>

          <CollapsiblePanel
            labelEn="Excerpt & SEO"
            filled={Boolean(form.excerptBn || form.seoDescription || form.ogImage)}
            errors={["excerptBn", "seoDescription", "ogImage"].flatMap((field) => errorsUnder(errors, field))}
          >
            <Field
              labelEn="Excerpt"
              hintBn={t("admin.editor.excerptHint")}
              error={errors.excerptBn}
            >
              <textarea
                value={form.excerptBn}
                onChange={(e) => set("excerptBn", e.target.value)}
                rows={3}
                placeholder={autoExcerpt}
                lang="bn"
                className={cn(inputClass, "resize-y")}
              />
            </Field>

            <Field
              labelEn="Meta description"
              hintBn={`${form.seoDescription.trim().length} characters · aim for 140–160`}
              error={errors.seoDescription}
            >
              <textarea
                value={form.seoDescription}
                onChange={(e) => set("seoDescription", e.target.value)}
                rows={2}
                lang="bn"
                className={cn(inputClass, "resize-y")}
              />
            </Field>

            <Field labelEn="OG image" error={errors.ogImage}>
              <input
                value={form.ogImage}
                onChange={(e) => set("ogImage", e.target.value)}
                placeholder="/og/….jpg"
                className={monoInputClass}
              />
            </Field>
          </CollapsiblePanel>

          {dirty && (
            <p className="text-xs text-accent">
              {t("admin.editor.unsavedChanges")}
            </p>
          )}
        </div>
      </fieldset>
    </div>
  );
}
