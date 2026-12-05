import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { PUBLISHED } from "@/lib/pieces";
import { KIND_META } from "@/lib/nav";
import { absoluteUrl } from "@/lib/utils";

/**
 * Slugs are Bengali, so every URL here has to be percent-encoded. A raw
 * Bengali slug inside <loc> is not a valid sitemap URL — the spec wants
 * RFC 3986 escaping, and validators (including Search Console's) reject it.
 */
function url(path: string) {
  return absoluteUrl(path);
}

function pieceUrl(kind: keyof typeof KIND_META, slug: string) {
  return url(`${KIND_META[kind].path}/${encodeURIComponent(slug)}`);
}

/**
 * Regenerated on every request.
 *
 * `force-dynamic` is load-bearing for the same reason as `/rss.xml`: it stops a
 * Vercel build failing on database access. The consequence is that this route
 * has no ISR cache, which makes two things untrue that a `revalidate = 3600`
 * export sitting here used to imply — it is not rebuilt hourly, and
 * `revalidatePath("/sitemap.xml")` has no cache entry to invalidate, so an
 * admin mutation calling it does nothing here. The dead export is gone rather
 * than left as documentation of a behaviour that isn't happening.
 *
 * Next serves this with `Cache-Control: public, max-age=0, must-revalidate`, so
 * there is no CDN caching either and the queries below run per request.
 * A metadata route cannot set its own headers; buying a CDN TTL means either
 * dropping `force-dynamic` (accepting build-time database access, as CI already
 * provides `DATABASE_URL`) or moving this to a route handler that can set
 * `s-maxage` the way `/rss.xml` does. Neither is urgent at 27 URLs.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pieces, authors, seriesList, referenceWorks] = await Promise.all([
    prisma.piece.findMany({
      where: PUBLISHED,
      select: { slug: true, kind: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.author.findMany({
      where: { pieces: { some: PUBLISHED } },
      select: { slug: true, updatedAt: true },
    }),
    prisma.series.findMany({
      where: { pieces: { some: PUBLISHED } },
      select: { slug: true, updatedAt: true },
    }),
    prisma.referenceWork.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const latestByKind = new Map<keyof typeof KIND_META, Date>();
  for (const { kind, updatedAt } of pieces) {
    if (!latestByKind.has(kind)) latestByKind.set(kind, updatedAt);
  }
  const newest = pieces[0]?.updatedAt;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: url("/"), lastModified: newest },
    { url: url("/writing"), lastModified: latestByKind.get("RACHANA") },
    { url: url("/blog"), lastModified: latestByKind.get("BLOG") },
    { url: url("/documentary"), lastModified: latestByKind.get("DOCUMENTARY") },
    { url: url("/resource/bangla-sahityer-timeline") },
    { url: url("/archive"), lastModified: newest },
    { url: url("/authors") },
    { url: url("/reference") },
    { url: url("/series") },
    { url: url("/letter") },
    { url: url("/about") },
    { url: url("/contact") },
    { url: url("/privacy") },
  ];

  const pieceRoutes: MetadataRoute.Sitemap = pieces.map((piece) => ({
    url: pieceUrl(piece.kind, piece.slug),
    lastModified: piece.updatedAt,
  }));

  const authorRoutes: MetadataRoute.Sitemap = authors.map((author) => ({
    url: url(`/authors/${encodeURIComponent(author.slug)}`),
    lastModified: author.updatedAt,
  }));

  const seriesRoutes: MetadataRoute.Sitemap = seriesList.map((series) => ({
    url: url(`/series/${encodeURIComponent(series.slug)}`),
    lastModified: series.updatedAt,
  }));

  const referenceRoutes: MetadataRoute.Sitemap = referenceWorks.map((work) => ({
    url: url(`/reference/${encodeURIComponent(work.slug)}`),
    lastModified: work.updatedAt,
  }));

  // /search and /bookmarks are deliberately absent: both are noindex, and a
  // sitemap entry for a noindex page is a contradiction crawlers report.
  return [...staticRoutes, ...pieceRoutes, ...authorRoutes, ...seriesRoutes, ...referenceRoutes];
}
