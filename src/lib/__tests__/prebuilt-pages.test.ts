/** Pages left out of the build are made on a visitor's request, which can exceed the Worker's CPU limit. */
const many = (n: number, extra = {}) => Array.from({ length: n }, (_, i) => ({ slug: `s-${i}`, ...extra }));

// Stands in for the database: honours `take`, so a cut-off in a query shows up here too.
const table = (rows: () => unknown[]) => ({
  findMany: jest.fn(async (args?: { take?: number }) => rows().slice(0, args?.take)),
});
const mockPrisma = {
  piece: table(() => [
    ...many(60, { kind: "DOCUMENTARY" }),
    ...many(30, { kind: "RACHANA" }),
    ...many(30, { kind: "BLOG" }),
  ]),
  author: table(() => many(25)),
  series: table(() => many(25, { pieces: [{ slug: "p" }] })),
  referenceWork: table(() => many(25)),
};
jest.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
// Pulls in ESM-only markdown packages that Jest does not transform.
jest.mock("@/components/pieces/article-view", () => ({ ArticleView: () => null }));

describe("pages made at build time", () => {
  it.each([
    ["documentary", 60, () => import("@/app/documentary/[slug]/page")],
    ["writing", 30, () => import("@/app/writing/[slug]/page")],
    ["blog", 30, () => import("@/app/blog/[slug]/page")],
    ["authors", 25, () => import("@/app/authors/[slug]/page")],
    ["series", 25, () => import("@/app/series/[slug]/page")],
    ["reference", 25, () => import("@/app/reference/[slug]/page")],
  ])("%s includes every page", async (_name, count, load) => {
    const page = (await load()) as { generateStaticParams?: () => Promise<unknown[]> };
    expect(await page.generateStaticParams?.()).toHaveLength(count);
  });

  it("only makes published reference works", async () => {
    const page = (await import("@/app/reference/[slug]/page")) as { generateStaticParams?: () => Promise<unknown[]> };
    await page.generateStaticParams?.();
    expect(mockPrisma.referenceWork.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { published: true } }),
    );
  });
});
export {};
