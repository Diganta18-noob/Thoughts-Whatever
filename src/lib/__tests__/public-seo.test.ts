import sitemap from "@/app/sitemap";
import { generateMetadata as archiveMetadata } from "@/app/archive/page";
import { countPieces } from "@/lib/pieces";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/utils";
import { pieceMetadata } from "@/lib/seo";

jest.mock("@/lib/pieces", () => ({
  PUBLISHED: { status: "PUBLISHED" },
  countPieces: jest.fn(),
}));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    piece: { findMany: jest.fn().mockResolvedValue([]) },
    author: { findMany: jest.fn().mockResolvedValue([]) },
    series: { findMany: jest.fn().mockResolvedValue([]) },
    referenceWork: { findMany: jest.fn().mockResolvedValue([{ slug: "বাংলা" }]) },
  },
}));

test("sitemap lists the directories and only requests published dossiers", async () => {
  const urls = (await sitemap()).map(({ url }) => url);
  expect(urls).toEqual(expect.arrayContaining([
    absoluteUrl("/authors"),
    absoluteUrl("/reference"),
    absoluteUrl(`/reference/${encodeURIComponent("বাংলা")}`),
  ]));
  expect(prisma.referenceWork.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { published: true },
  }));
});

test("archive canonical preserves populated unfiltered pages only", async () => {
  jest.mocked(countPieces).mockResolvedValue(51);
  const canonical = async (searchParams: Record<string, string>) =>
    (await archiveMetadata({ searchParams: Promise.resolve(searchParams) })).alternates?.canonical;

  expect(await canonical({ page: "2" })).toBe("/archive?page=2");
  expect(await canonical({ page: "3" })).toBe("/archive");
  expect(await canonical({ page: "2", year: "2026" })).toBe("/archive");
  expect(await canonical({ page: "1" })).toBe("/archive");
});

test("coverless pieces use a raster share image and a bounded excerpt", () => {
  const metadata = pieceMetadata({
    slug: "sample",
    kind: "BLOG",
    titleBn: "বাংলা",
    excerptBn: "বাংলা ".repeat(100),
    bodyBn: "বাংলা",
    coverImage: "/api/cover/piece/sample",
    shareCoverImage: null,
    publishedAt: null,
  });
  expect(metadata.description?.length).toBeLessThanOrEqual(160);
  expect(metadata.openGraph?.images).toEqual([{ url: absoluteUrl("/brand/og-default.png") }]);
});

test("section sitemap dates follow their own latest editorial update", async () => {
  const writingUpdated = new Date("2026-12-06");
  const blogUpdated = new Date("2026-11-01");
  jest.mocked(prisma.piece.findMany).mockResolvedValueOnce([
    { kind: "RACHANA", slug: "writing", publishedAt: new Date("2026-08-30"), updatedAt: writingUpdated },
    { kind: "BLOG", slug: "blog", publishedAt: new Date("2026-08-30"), updatedAt: blogUpdated },
  ] as Awaited<ReturnType<typeof prisma.piece.findMany>>);
  const routes = new Map((await sitemap()).map((route) => [route.url, route.lastModified]));
  expect(routes.get(absoluteUrl("/"))).toEqual(writingUpdated);
  expect(routes.get(absoluteUrl("/writing"))).toEqual(writingUpdated);
  expect(routes.get(absoluteUrl("/blog"))).toEqual(blogUpdated);
  expect(routes.get(absoluteUrl("/contact"))).toBeUndefined();
});
