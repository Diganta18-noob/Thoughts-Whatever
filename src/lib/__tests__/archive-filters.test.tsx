import { renderToStaticMarkup } from "react-dom/server";
import ArchivePage from "@/app/archive/page";
import { LanguageProvider } from "@/components/providers/language-provider";
import { prisma } from "@/lib/prisma";

jest.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
jest.mock("@/components/pieces/piece-card", () => ({ PieceRow: () => <span>row</span> }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    piece: { findMany: jest.fn() },
    author: { findMany: jest.fn() },
    series: { findMany: jest.fn() },
    tag: { findMany: jest.fn() },
  },
}));

const db = jest.mocked(prisma, { shallow: false }) as unknown as Record<string, { findMany: jest.Mock }>;

async function render(searchParams: Record<string, string>, rows = 1) {
  const list = Array.from({ length: rows }, (_, i) => ({ slug: `p${i}`, kind: "DOCUMENTARY" }));
  db.piece.findMany.mockImplementation(async ({ skip }: { skip?: number }) =>
    skip === undefined
      ? [
          { kind: "DOCUMENTARY", publishedAt: new Date("2026-01-01") },
          { kind: "DOCUMENTARY", publishedAt: new Date("2019-01-01") },
        ]
      : list,
  );
  const html = renderToStaticMarkup(
    <LanguageProvider>{await ArchivePage({ searchParams: Promise.resolve(searchParams) })}</LanguageProvider>,
  );
  return [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((m) => ({
    href: m[1].replace(/&amp;/g, "&"),
    text: m[2].replace(/<[^>]+>/g, ""),
  }));
}

beforeEach(() => {
  db.author.findMany.mockResolvedValue([
    { slug: "full", nameBn: "Full", era: null, _count: { pieces: 8 } },
    { slug: "empty", nameBn: "Empty", era: null, _count: { pieces: 0 } },
  ]);
  db.tag.findMany.mockResolvedValue([{ slug: "t", labelBn: "Tag", kind: "THEME", _count: { pieces: 0 } }]);
  db.series.findMany.mockResolvedValue([{ slug: "s", titleBn: "Series", _count: { pieces: 3 } }]);
});

test("filters show real counts and leave out the empty ones", async () => {
  const links = await render({});
  expect(links).toContainEqual({ href: "/archive?author=full", text: "Full8" });
  expect(links).toContainEqual({ href: "/archive?series=s", text: "Series3" });
  const hrefs = links.map((l) => l.href);
  expect(hrefs).toContain("/archive?kind=DOCUMENTARY");
  expect(hrefs).toContain("/archive?year=2019");
  for (const gone of ["author=empty", "tag=t", "kind=BLOG"]) expect(hrefs).not.toContain(`/archive?${gone}`);
});

test("counts cover published pieces only", async () => {
  await render({});
  expect(db.author.findMany.mock.calls.at(-1)[0].select._count).toMatchObject({
    select: { pieces: { where: { status: "PUBLISHED" } } },
  });
});

test("an empty filter that is already chosen stays, so it can be cleared", async () => {
  expect((await render({ author: "empty" })).map((l) => l.text)).toContain("Empty0");
});

test("page links move one page and keep the filters", async () => {
  const links = await render({ author: "full", page: "3" }, 50);
  expect(links.find((l) => l.text.includes("Previous"))?.href).toBe("/archive?author=full&page=2");
  expect(links.find((l) => l.text.includes("Next"))?.href).toBe("/archive?author=full&page=4");
  const second = await render({ page: "2" });
  expect(second.find((l) => l.text.includes("Previous"))?.href).toBe("/archive");
});
