import type { Metadata, Viewport } from "next";
import {
  Noto_Serif_Bengali,
  Hind_Siliguri,
  Anek_Bangla,
  Baloo_Da_2,
  Galada,
  Fraunces,
  Inter,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

import { ThemeScript } from "@/components/providers/theme-script";
import { AppProviders } from "@/components/providers";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublicChrome } from "@/components/layout/public-chrome";
import { siteConfig, absoluteUrl } from "@/lib/utils";
import { JsonLd, websiteJsonLd, organizationJsonLd } from "@/lib/seo";

/* ─── Type ────────────────────────────────────────────────────
   Real weights are loaded for every face that is ever set bold.
   Nothing here relies on the browser synthesising a weight, because
   synthetic bold destroys Bengali conjuncts. See globals.css.
   ─────────────────────────────────────────────────────────── */

// Body — literary Bengali. Variable weight, excellent যুক্তাক্ষর rendering.
const bengaliSerif = Noto_Serif_Bengali({
  subsets: ["bengali"],
  display: "swap",
  variable: "--font-bengali-serif",
  fallback: ["SolaimanLipi", "Kalpurush", "Vrinda", "serif"],
});

// Bengali sans — captions, labels, UI written in Bangla.
const bengaliSans = Hind_Siliguri({
  preload: false,
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-bengali-sans",
  fallback: ["SolaimanLipi", "Kalpurush", "sans-serif"],
});

// Optional reader-selectable Bengali editorial sans.
const bengaliAnek = Anek_Bangla({
  preload: false,
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-bengali-anek",
  fallback: ["SolaimanLipi", "Kalpurush", "sans-serif"],
});

// Optional reader-selectable warm rounded Bengali face.
const bengaliBaloo = Baloo_Da_2({
  preload: false,
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-bengali-baloo",
  fallback: ["SolaimanLipi", "Kalpurush", "sans-serif"],
});

// Wordmark only.
const bengaliDisplay = Galada({
  preload: false,
  subsets: ["bengali", "latin"],
  weight: "400",
  display: "optional",
  variable: "--font-bengali-display",
});

// Latin serif for the English chrome — carries the journal feel.
const latinSerif = Fraunces({
  preload: false,
  subsets: ["latin"],
  display: "optional",
  variable: "--font-latin-serif",
  axes: ["SOFT", "WONK", "opsz"],
});

const latinSans = Inter({
  preload: false,
  subsets: ["latin"],
  display: "swap",
  variable: "--font-latin-sans",
});

// Archive labels on documentary pages.
const mono = JetBrains_Mono({
  preload: false,
  subsets: ["latin"],
  display: "optional",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s — ${siteConfig.name}`,
  },
  description:
    "Thoughts Whatever — বাংলা সাহিত্য নিয়ে পূর্ণাঙ্গ রচনা, পাঠ-পর্যালোচনা ও গবেষণাধর্মী তথ্যচিত্রের একটি মুক্ত ডিজিটাল প্ল্যাটফর্ম ও আর্কাইভ।",
  keywords: [
    "Thoughts Whatever",
    "বাংলা সাহিত্য",
    "বাংলা প্রবন্ধ",
    "রবীন্দ্রনাথ",
    "জীবনানন্দ দাশ",
    "কাজী নজরুল ইসলাম",
    "বাংলা কবিতা",
    "তথ্যচিত্র",
    "Bengali literature",
    "Bengali literature essays",
  ],
  authors: [{ name: siteConfig.nameEn, url: siteConfig.url }],
  alternates: {
    types: { "application/rss+xml": absoluteUrl("/rss.xml") },
  },
  icons: {
    icon: [
      { url: "/brand/logo-icon.svg", type: "image/svg+xml" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  },
  openGraph: {
    type: "website",
    locale: "bn_IN",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description:
      "Thoughts Whatever — বাংলা সাহিত্য নিয়ে পূর্ণাঙ্গ রচনা, পাঠ-পর্যালোচনা ও গবেষণাধর্মী তথ্যচিত্রের একটি মুক্ত ডিজিটাল প্ল্যাটফর্ম ও আর্কাইভ।",
    images: [
      {
        url: absoluteUrl("/brand/og-default.png"),
        width: 1200,
        height: 630,
        alt: "Thoughts Whatever — t.w logo",
      },
    ],
  },
  twitter: { card: "summary_large_image", images: [absoluteUrl("/brand/og-default.png")] },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION,
    other: {
      "msvalidate.01": process.env.NEXT_PUBLIC_BING_VERIFICATION || "",
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FDFBF5" },
    { media: "(prefers-color-scheme: dark)", color: "#0D0D0E" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The document language follows the editorial content. UI labels carry their own lang.
    <html
      lang="bn"
      data-theme="cream"
      suppressHydrationWarning
      className={[
        bengaliSerif.variable,
        bengaliSans.variable,
        bengaliAnek.variable,
        bengaliBaloo.variable,
        bengaliDisplay.variable,
        latinSerif.variable,
        latinSans.variable,
        mono.variable,
      ].join(" ")}
    >
      <head>
        <ThemeScript />
        <JsonLd data={websiteJsonLd()} />
        <JsonLd data={organizationJsonLd()} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-4 focus:py-2 focus:text-surface"
        >
          মূল লেখা বা বিষয়বস্তুতে যান (Skip to content)
        </a>
        <AppProviders>
          <PublicChrome>
            <SiteHeader />
          </PublicChrome>
          <main id="main-content" className="flex-1">{children}</main>
          <PublicChrome>
            <SiteFooter />
          </PublicChrome>
        </AppProviders>
      </body>
    </html>
  );
}
