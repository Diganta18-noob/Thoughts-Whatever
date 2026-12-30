"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

/**
 * A small label under an icon button, shown on mouse hover and keyboard focus.
 *
 * Plain CSS on purpose: it sits in the header of every public page, where the
 * Radix tooltip's positioning code would be downloaded by every reader. Put it
 * inside a button with the `group/hint relative` classes and an `aria-label`,
 * which is what screen readers announce. Touch screens never show it.
 */
export function Hint({ children, align = "center" }: { children: string; align?: "center" | "end" }) {
  const { locale, isBn } = useLanguage();

  return (
    <span
      aria-hidden
      lang={locale}
      data-print="hide"
      className={cn(
        "pointer-events-none absolute top-full z-50 mt-1 hidden whitespace-nowrap rounded-card border border-rule bg-surface-raised px-2 py-1 text-xs font-normal normal-case tracking-normal text-content shadow-card",
        "group-focus-visible/hint:block [@media(hover:hover)]:group-hover/hint:block group-aria-expanded/hint:!hidden",
        align === "end" ? "right-0" : "left-1/2 -translate-x-1/2",
        isBn ? "font-bengali-sans" : "font-sans",
      )}
    >
      {children}
    </span>
  );
}
