import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArticleView } from "@/components/pieces/article-view";
import { JsonLd, articleJsonLd, breadcrumbJsonLd, pieceMetadata } from "@/lib/seo";
import {
  getPieceBySlug,
  getRelatedPieces,
  getSeriesNeighbours,
} from "@/lib/pieces";
import { getBuildTimeSlugs } from "@/lib/build-params";

export const revalidate = 86400;

function decodeSlug(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateStaticParams() {
  try {
    const slugs = await getBuildTimeSlugs();
    return slugs
      .filter((p) => p.kind === "DOCUMENTARY")
      .map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

type RouteProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata(props: RouteProps): Promise<Metadata> {
  const params = await props?.params;
  const rawSlug = params?.slug || "";
  // No timeout or fallback title: it would be saved with the page and served for
  // a day. If the read fails, the build retries or the old page stays.
  const piece = await getPieceBySlug(decodeSlug(rawSlug), "DOCUMENTARY");
  if (!piece) return { title: "পাওয়া গেল না" };
  return pieceMetadata(piece);
}

export default async function DocumentaryPiecePage(props: RouteProps) {
  const params = await props?.params;
  const rawSlug = params?.slug || "";
  const piece = await getPieceBySlug(decodeSlug(rawSlug), "DOCUMENTARY");
  if (!piece) notFound();

  const [related, neighbours] = await Promise.all([
    getRelatedPieces({
      slug: piece.slug,
      authorSlugs: piece.authors.map((a) => a.slug),
      tagSlugs: piece.tags.map((t) => t.slug),
    }),
    piece.seriesId ? getSeriesNeighbours(piece.seriesId, piece.seriesOrder) : Promise.resolve({ prev: null, next: null }),

  ]);

  return (
    <>
      <JsonLd data={articleJsonLd(piece)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "মূল পাতা", path: "/" },
          { name: "ডকুমেন্টারি", path: "/documentary" },
          { name: piece.titleBn, path: `/documentary/${encodeURIComponent(piece.slug)}` },
        ])}
      />
      <ArticleView piece={piece} related={related} neighbours={neighbours} />
    </>
  );
}
