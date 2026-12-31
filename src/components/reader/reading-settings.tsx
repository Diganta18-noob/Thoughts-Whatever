"use client";

import { useEffect, useRef, useState } from "react";
import { Type, RotateCcw, Check } from "lucide-react";
import {
  LEADING_RANGE,
  READING_DEFAULTS,
  SIZE_RANGE,
  useReading,
  type BengaliFont,
  type Theme,
} from "@/components/providers/reading-provider";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/components/providers/language-provider";
import { Hint } from "@/components/ui/hint";

interface ThemeOption {
  id: Theme;
  label: string;
  subLabel: string;
  bg: string;
  previewText: string;
  borderPreview: string;
}

const THEMES: ThemeOption[] = [
  {
    id: "cream",
    label: "Light",
    subLabel: "Clean & Bright",
    bg: "#FAF8F5",
    previewText: "#1C1917",
    borderPreview: "rgba(0, 0, 0, 0.08)",
  },
  {
    id: "sepia",
    label: "Sepia",
    subLabel: "Warm & Gentle",
    bg: "#F2E8DC",
    previewText: "#2B2118",
    borderPreview: "rgba(0, 0, 0, 0.08)",
  },
  {
    id: "night",
    label: "Dark",
    subLabel: "Calm & Focused",
    bg: "#0F0F10",
    previewText: "#E7E5E4",
    borderPreview: "rgba(255, 255, 255, 0.1)",
  },
];

const BENGALI_FONTS: Array<{
  id: BengaliFont;
  label: string;
  sample: string;
  family: string;
}> = [
  { id: "serif", label: "Noto Serif", sample: "ভুত ভবিষ্যৎ", family: "var(--font-bengali-serif), serif" },
  { id: "sans", label: "Hind Siliguri", sample: "ভুত ভবিষ্যৎ", family: "var(--font-bengali-sans), sans-serif" },
  { id: "anek", label: "Anek Bangla", sample: "ভুত ভবিষ্যৎ", family: "var(--font-bengali-anek), sans-serif" },
  { id: "baloo", label: "Baloo Da 2", sample: "ভুত ভবিষ্যৎ", family: "var(--font-bengali-baloo), sans-serif" },
];

export function ReadingSettingsButton() {
  const [open, setOpen] = useState(false);
  const t = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { theme, setTheme, reading, setReading, reset } = useReading();

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" data-print="hide">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("header.reading")}
        className={cn(
          "group/hint relative grid h-10 w-10 sm:h-11 sm:w-11 min-h-[44px] min-w-[44px] place-items-center rounded-full text-content-soft transition hover:bg-content/5 hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
          open && "bg-content/10 text-content",
        )}
      >
        <Type className="h-[1.05rem] w-[1.05rem]" />
        <Hint>{t("header.reading")}</Hint>
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Reading settings"
          className="fixed inset-x-4 top-20 z-50 w-auto max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[24rem] sm:max-w-[calc(100vw-2rem)] animate-fade-up rounded-md border border-rule/80 bg-surface-raised p-4 sm:p-6 shadow-2xl shadow-black/25 backdrop-blur-md"
        >
          {/* Header & Reset */}
          <div className="flex items-center justify-between pb-4 border-b border-rule/60">
            <div>
              <h2 className="font-serif text-base font-medium text-content tracking-tight">
                Reading
              </h2>
              <p className="text-[0.75rem] text-content-faint mt-0.5">
                Customize your reading experience
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="group flex items-center gap-1.5 text-xs text-content-faint transition hover:text-accent font-mono"
            >
              <RotateCcw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-rotate-90" />
              Reset
            </button>
          </div>

          {/* Section: Theme */}
          <div className="pt-5 pb-5 border-b border-rule/60">
            <span className="block text-xs font-mono tracking-[0.14em] text-content-faint uppercase mb-3">
              Theme
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {THEMES.map((t) => {
                const isActive = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    aria-pressed={isActive}
                    className={cn(
                      "group relative flex flex-col items-center justify-between rounded-md p-2.5 transition-all duration-200 cursor-pointer border text-left",
                      isActive
                        ? "border-accent bg-accent/[0.08] shadow-sm ring-1 ring-accent/30"
                        : "border-rule/80 hover:border-content-faint hover:bg-content/[0.02]",
                    )}
                  >
                    {/* Visual Color Preview Box */}
                    <div
                      className="relative flex items-center justify-center w-full h-10 rounded-sm mb-2.5 transition-transform duration-200 group-hover:scale-[1.02] border"
                      style={{
                        backgroundColor: t.bg,
                        borderColor: t.borderPreview,
                      }}
                    >
                      <span
                        className="font-serif text-xs font-semibold select-none"
                        style={{ color: t.previewText }}
                      >
                        Aa
                      </span>
                      {isActive && (
                        <div className="absolute top-1 right-1 rounded-full bg-accent p-0.5 text-white shadow-xs">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* Theme Label */}
                    <span
                      className={cn(
                        "text-xs font-medium tracking-tight select-none transition-colors",
                        isActive ? "text-accent font-semibold" : "text-content-soft group-hover:text-content",
                      )}
                    >
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Bengali Font */}
          <div className="pt-5 pb-5 border-b border-rule/60">
            <span className="block text-xs font-mono tracking-[0.14em] text-content-faint uppercase mb-3">
              Bengali Font
            </span>
            <div className="grid grid-cols-2 gap-2">
              {BENGALI_FONTS.map((f) => {
                const isActive = reading.font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReading({ font: f.id })}
                    aria-pressed={isActive}
                    className={cn(
                      "relative flex flex-col items-start rounded-md border px-3 py-2 text-left transition-all cursor-pointer",
                      isActive
                        ? "border-accent bg-accent/[0.08] ring-1 ring-accent/30"
                        : "border-rule/80 hover:border-content-faint hover:bg-content/[0.02]",
                    )}
                  >
                    <span
                      className="text-base leading-snug text-content"
                      style={{ fontFamily: f.family, fontSynthesis: "none" }}
                    >
                      {f.sample}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 font-mono text-[11px]",
                        isActive ? "text-accent font-semibold" : "text-content-faint",
                      )}
                    >
                      {f.label}
                    </span>
                    {isActive && (
                      <div className="absolute top-2 right-2 rounded-full bg-accent p-0.5 text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Typography Sliders */}
          <div className="pt-5 pb-4 space-y-5">
            {/* Text Size Slider */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-mono tracking-[0.14em] text-content-faint uppercase">
                  Text Size
                </span>
                <span className="text-xs font-mono font-medium text-content-soft">
                  {reading.size}px
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[0.8125rem] font-serif font-medium text-content-faint select-none">
                  A−
                </span>
                <input
                  type="range"
                  min={SIZE_RANGE.min}
                  max={SIZE_RANGE.max}
                  step={SIZE_RANGE.step}
                  value={reading.size}
                  onChange={(e) => setReading({ size: Number(e.target.value) })}
                  className="w-full h-1.5 bg-rule/70 rounded-lg appearance-none cursor-pointer accent-[rgb(var(--accent))]"
                  aria-label="Text size"
                />
                <span className="text-[1.0625rem] font-serif font-semibold text-content-faint select-none">
                  A+
                </span>
              </div>
            </div>

            {/* Line Height Slider */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-mono tracking-[0.14em] text-content-faint uppercase">
                  Line Height
                </span>
                <span className="text-xs font-mono font-medium text-content-soft">
                  {reading.leading.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-content-faint select-none tracking-tighter">
                  ≡
                </span>
                <input
                  type="range"
                  min={LEADING_RANGE.min}
                  max={LEADING_RANGE.max}
                  step={LEADING_RANGE.step}
                  value={reading.leading}
                  onChange={(e) => setReading({ leading: Number(e.target.value) })}
                  className="w-full h-1.5 bg-rule/70 rounded-lg appearance-none cursor-pointer accent-[rgb(var(--accent))]"
                  aria-label="Line height"
                />
                <span className="text-sm font-mono text-content-faint select-none tracking-widest">
                  ≡
                </span>
              </div>
            </div>
          </div>

          {/* Footer Note */}
          <div className="mt-2 pt-3.5 border-t border-rule/50 flex items-center justify-center">
            <p className="text-xs text-content-faint text-center">
              Settings are saved automatically
            </p>
          </div>
          {reading.size === READING_DEFAULTS.size &&
            reading.leading === READING_DEFAULTS.leading && (
              <span className="sr-only">Default reading settings are active.</span>
            )}
        </div>
      )}
    </div>
  );
}
