"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Instagram, Menu, X } from "lucide-react";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/lib/nav";
import { siteConfig, cn } from "@/lib/utils";
import { ReadingSettingsButton } from "@/components/reader/reading-settings";
import { SearchDialog } from "@/components/search/search-dialog";
import { useBookmarks } from "@/components/providers/bookmarks-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Hint } from "@/components/ui/hint";
import { LanguageToggle } from "@/components/layout/language-toggle";

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => { if (desktop.matches) setMenuOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [menuOpen]);
  const { bookmarks, ready } = useBookmarks();
  const { t, locale, isBn } = useLanguage();

  // Close the mobile menu on navigation.
  useEffect(() => setMenuOpen(false), [pathname]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      data-print="hide"
      className="sticky top-0 z-30 border-b border-rule bg-surface/90 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-3 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="group flex min-h-[44px] items-center gap-2.5 shrink-0"
          aria-label={t("header.home", { site: siteConfig.nameEn })}
        >
          <span className="font-serif text-xl sm:text-2xl font-bold tracking-tighter text-content transition-colors group-hover:text-accent leading-none">
            t.w
          </span>
          <span className="h-4 w-[1px] bg-rule/80 self-center hidden sm:block" />
          <div className="hidden sm:flex flex-col justify-center">
            <span className="font-serif text-sm font-semibold tracking-tight leading-none text-content transition-colors group-hover:text-accent">
              thoughts.whatever
            </span>
            <span
              className={cn(
                "text-xs leading-none mt-1 tracking-wider text-content-faint",
                isBn ? "font-bengali-sans" : "font-mono",
              )}
            >
              {isBn ? siteConfig.tagline : siteConfig.taglineEn}
            </span>
          </div>
        </Link>

        <nav
          lang={locale}
          className="ml-auto hidden items-center gap-1.5 xl:flex"
          aria-label={t("nav.sections")}
        >
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "relative rounded-sm px-3.5 py-2 text-sm font-medium transition-colors",
                isBn ? "font-bengali" : "font-serif",
                isActive(item.href)
                  ? "text-accent font-semibold"
                  : "text-content/85 hover:text-content",
              )}
            >
              {isBn ? item.labelBn : item.labelEn}
              {isActive(item.href) && (
                <span className="absolute inset-x-3.5 -bottom-px h-0.5 bg-accent" />
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-0 sm:gap-2.5 xl:ml-4">
          <SearchDialog />
          <LanguageToggle />
          <ReadingSettingsButton />

          <Link
            href="/bookmarks"
            aria-label={t("header.saved")}
            className="group/hint relative grid h-10 w-10 sm:h-11 sm:w-11 min-h-[44px] min-w-[44px] place-items-center rounded-full text-content-soft transition hover:bg-content/5 hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
          >
            <Bookmark className="h-[1.05rem] w-[1.05rem]" />
            {ready && bookmarks.length > 0 && (
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" />
            )}
            <Hint>{t("header.saved")}</Hint>
          </Link>

          <a
            href={siteConfig.instagram}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("header.instagram")}
            className="group/hint relative hidden h-10 w-10 sm:h-11 sm:w-11 min-h-[44px] min-w-[44px] place-items-center rounded-full text-content-soft transition hover:bg-content/5 hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent sm:grid"
          >
            <Instagram className="h-[1.05rem] w-[1.05rem]" />
            <Hint>{t("header.instagram")}</Hint>
          </a>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? t("header.closeMenu") : t("header.openMenu")}
            className="group/hint relative grid h-10 w-10 min-h-[44px] min-w-[44px] place-items-center rounded-full text-content-soft transition hover:bg-content/5 hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent xl:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <Hint align="end">{t("header.openMenu")}</Hint>
          </button>
        </div>
      </div>

      {/* Mobile menu — shows both languages, since this is where a reader
          orients themselves. */}
      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain animate-fade-in border-t border-rule bg-surface-raised xl:hidden"
          aria-label={t("nav.sections")}
        >
          <ul className="divide-y divide-rule/60">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "flex items-baseline justify-between px-5 py-3.5 transition",
                    isActive(item.href) ? "bg-accent/5" : "hover:bg-content/[0.03]",
                  )}
                >
                  <span
                    lang={locale}
                    className={cn(
                      "text-[0.9375rem]",
                      isBn ? "font-bengali" : "font-serif",
                      isActive(item.href) ? "text-accent" : "text-content",
                    )}
                  >
                    {isBn ? item.labelBn : item.labelEn}
                  </span>
                  {!isBn && (
                    <span className="font-bengali text-sm text-content-faint">
                      {item.labelBn}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
