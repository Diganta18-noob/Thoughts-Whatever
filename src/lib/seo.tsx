import type { Metadata } from "next";
import { absoluteUrl, siteConfig } from "@/lib/utils";
import { absoluteCoverUrl, absoluteImageUrl } from "@/lib/images";
import { deriveExcerpt } from "@/lib/markdown";
import { piecePath, KIND_META, type PieceKindKey } from "@/lib/nav";
import { toIsoString } from "@/lib/i18n/format";
import { authorSameAs } from "@/lib/author-entities";
import { isTemplateDescription } from "@/lib/seo-description";

type SeoPiece = {
  slug: string;
  kind: PieceKindKey;
  titleBn: string;
  titleEn?: string | null;
  subtitleBn?: string | null;
  dekBn?: string | null;
  excerptBn?: string | null;
  bodyBn: string;
  coverImage?: string | null;
  ogImage?: string | null;
  shareCoverImage?: string | null;
  seoDescription?: string | null;
  publishedAt: Date | null;
  updatedAt?: Date;
  authors?: { nameBn: string; slug?: string }[];
  tags?: { labelBn: string }[];
};

const defaultShareImage = absoluteUrl("/brand/og-default.png");

function rasterImage(value?: string | null) {
  return /(?:\.svgz?(?:[?#]|$)|^data:image\/svg\+xml)/i.test(value?.trim() ?? "")
    ? null
    : value?.trim() || null;
}

export function coverShareImage(owner: "piece" | "series", slug: string, cover?: string | null) {
  const image = rasterImage(cover);
  return image ? absoluteCoverUrl(owner, slug, image) : defaultShareImage;
}

function shareImage(piece: SeoPiece): string {
  return absoluteImageUrl(rasterImage(piece.ogImage)) ??
    coverShareImage("piece", piece.slug,
      piece.shareCoverImage === undefined ? piece.coverImage : piece.shareCoverImage);
}

function pieceDescription(piece: SeoPiece) {
  const written = [piece.seoDescription, piece.excerptBn, piece.dekBn]
    .map((text) => text?.trim())
    .find((text) => text && !isTemplateDescription(text));
  if (written && written === piece.seoDescription?.trim()) return written;
  return deriveExcerpt(written || piece.bodyBn, 159);
}

/**
 * Metadata for a page that is not a piece. Next replaces `openGraph` whole
 * instead of merging it, so a page that sets only some fields loses the share
 * image, and one that sets none is shared as the homepage.
 */
export function pageMetadata({ title, description, path, image, type = "website" }: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: "website" | "profile" | "article";
}): Metadata {
  const url = absoluteUrl(path);
  const images = [{ url: absoluteImageUrl(rasterImage(image)) ?? defaultShareImage }];
  const socialTitle = `${title} — ${siteConfig.name}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type, url, title: socialTitle, description, siteName: siteConfig.name, locale: "bn_IN", images },
    twitter: { card: "summary_large_image", title: socialTitle, description, images },
  };
}

/** A section landing page and the entries it lists. */
export function collectionJsonLd({ path, name, description, items }: {
  path: string;
  name: string;
  description: string;
  items: { name: string; path: string }[];
}) {
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: "bn-IN",
    isPartOf: { "@id": `${siteConfig.url}/#website` },
    publisher: { "@id": `${siteConfig.url}/#organization` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}

export function pieceMetadata(piece: SeoPiece): Metadata {
  const url = absoluteUrl(piecePath(piece.kind, piece.slug));
  const description = pieceDescription(piece);

  const image = shareImage(piece);

  return {
    title: piece.titleBn,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: piece.titleBn,
      description,
      siteName: siteConfig.name,
      locale: "bn_IN",
      publishedTime: toIsoString(piece.publishedAt),
      modifiedTime: toIsoString(piece.updatedAt),
      tags: piece.tags?.map((t) => t.labelBn),
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title: piece.titleBn,
      description,
      images: [image],
    },
  };
}

export function articleJsonLd(piece: SeoPiece) {
  const url = absoluteUrl(piecePath(piece.kind, piece.slug));

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: piece.titleBn,
    alternativeHeadline: piece.titleEn || piece.subtitleBn || undefined,
    description: pieceDescription(piece) || undefined,
    inLanguage: "bn-IN",
    image: shareImage(piece),
    datePublished: toIsoString(piece.publishedAt),
    dateModified: toIsoString(piece.updatedAt ?? piece.publishedAt),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    isPartOf: {
      "@type": "WebSite",
      "@id": `${siteConfig.url}/#website`,
      name: siteConfig.name,
    },
    // The writer is Thoughts Whatever. `authors` on a piece are the literary
    // figures it is *about* (Bankim, Tagore…) — naming them as author told Google
    // that Bankimchandra wrote this essay.
    author: {
      "@type": "Organization",
      "@id": `${siteConfig.url}/#organization`,
      name: siteConfig.name,
      url: siteConfig.url,
      sameAs: [siteConfig.instagram].filter(Boolean),
    },
    publisher: {
      "@type": "Organization",
      "@id": `${siteConfig.url}/#organization`,
      name: siteConfig.name,
      url: siteConfig.url,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/brand/logo-full.svg"),
      },
      sameAs: [siteConfig.instagram].filter(Boolean),
    },
    about: piece.authors?.length
      ? piece.authors.map(({ nameBn, slug }) => ({
          "@type": "Person",
          name: nameBn,
          ...(slug ? { url: absoluteUrl(`/authors/${slug}`), sameAs: authorSameAs(slug) } : {}),
        }))
      : undefined,
    wordCount: piece.bodyBn ? piece.bodyBn.split(/\s+/).filter(Boolean).length : undefined,
    keywords: piece.tags?.map((t) => t.labelBn).join(", ") || undefined,
    articleSection: KIND_META[piece.kind].labelEn,
  };
}

export function breadcrumbJsonLd(
  trail: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteConfig.url}/#organization`,
    name: siteConfig.name,
    alternateName: [siteConfig.nameEn, "Thoughts Whatever", "t.w"],
    url: siteConfig.url,
    logo: absoluteUrl("/brand/logo-full.svg"),
    image: absoluteUrl("/brand/logo-full.svg"),
    sameAs: [siteConfig.instagram].filter(Boolean),
    description: `${siteConfig.tagline} — ${siteConfig.taglineEn}. An independent publication and archive dedicated to Bengali literature, close reading, and historical documentary.`,
    knowsAbout: [
      "Bengali literature",
      "বাংলা সাহিত্য",
      "Rabindranath Tagore",
      "Jibanananda Das",
      "Kazi Nazrul Islam",
      "Literary close reading",
      "Documentary essays",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "editorial inquiry",
      url: absoluteUrl("/contact"),
      availableLanguage: ["Bengali", "English", "bn", "en"],
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteConfig.url}/#website`,
    name: siteConfig.name,
    alternateName: [siteConfig.nameEn, "Thoughts Whatever", "t.w"],
    url: siteConfig.url,
    description: `${siteConfig.tagline} — ${siteConfig.taglineEn}`,
    inLanguage: ["bn", "en"],
    publisher: organizationJsonLd(),
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: absoluteUrl("/archive?q={search_term_string}"),
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function homeWebPageJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${siteConfig.url}/#webpage`,
    url: `${siteConfig.url}/`,
    name: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: "বাংলা সাহিত্য নিয়ে পূর্ণাঙ্গ লেখা, পাঠ-পর্যালোচনা ও তথ্যচিত্র। রিলের পিছনের সম্পূর্ণ রচনা ও গবেষণাপত্র।",
    inLanguage: "bn-IN",
    isPartOf: {
      "@type": "WebSite",
      "@id": `${siteConfig.url}/#website`,
    },
    about: {
      "@type": "Organization",
      "@id": `${siteConfig.url}/#organization`,
    },
  };
}

export function aboutPageJsonLd() {
  const url = absoluteUrl("/about");
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${url}#webpage`,
    url,
    name: `পরিচয় (About) — ${siteConfig.name}`,
    description: `${siteConfig.name} — বাংলা সাহিত্য, পাঠ ও তথ্যচিত্র নিয়ে একটি স্বাধীন ডিজিটাল পত্রিকা ও আর্কাইভ।`,
    inLanguage: "bn-IN",
    isPartOf: {
      "@type": "WebSite",
      "@id": `${siteConfig.url}/#website`,
    },
    mainEntity: {
      "@type": "Organization",
      "@id": `${siteConfig.url}/#organization`,
    },
  };
}

export function authorPersonJsonLd(author: {
  slug: string;
  nameBn: string;
  nameEn?: string | null;
  bioBn?: string | null;
  portrait?: string | null;
  era?: string | null;
}) {
  const url = absoluteUrl(`/authors/${author.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: author.nameBn,
    alternateName: author.nameEn || undefined,
    description: author.bioBn || undefined,
    image: absoluteImageUrl(author.portrait) ?? undefined,
    url,
    sameAs: authorSameAs(author.slug),
    mainEntityOfPage: {
      "@type": "ProfilePage",
      "@id": url,
    },
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  if (!faqs || faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function seriesJsonLd(series: {
  slug: string;
  titleBn: string;
  descriptionBn?: string | null;
  coverImage?: string | null;
  pieces: {
    slug: string;
    kind: PieceKindKey;
    titleBn: string;
    seriesOrder?: number | null;
    publishedAt: Date | null;
  }[];
}) {
  const url = absoluteUrl(`/series/${series.slug}`);
  const image = coverShareImage("series", series.slug, series.coverImage);

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWorkSeries",
    name: series.titleBn,
    headline: series.titleBn,
    description: series.descriptionBn || undefined,
    url,
    inLanguage: "bn-IN",
    image,
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/brand/logo-full.svg"),
      },
      sameAs: [siteConfig.instagram].filter(Boolean),
    },
    hasPart: series.pieces.map((piece, i) => ({
      "@type": "Article",
      position: piece.seriesOrder ?? i + 1,
      name: piece.titleBn,
      headline: piece.titleBn,
      url: absoluteUrl(piecePath(piece.kind, piece.slug)),
      inLanguage: "bn-IN",
      datePublished: toIsoString(piece.publishedAt),
      author: {
        "@type": "Organization",
        name: siteConfig.name,
        url: siteConfig.url,
      },
      image,
    })),
  };
}

export function itemListJsonLd(
  pieces: { slug: string; kind: PieceKindKey; titleBn: string }[],
  listName: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    numberOfItems: pieces.length,
    itemListElement: pieces.map((piece, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: piece.titleBn,
      url: absoluteUrl(piecePath(piece.kind, piece.slug)),
    })),
  };
}

export function JsonLd({ data }: { data: unknown }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

