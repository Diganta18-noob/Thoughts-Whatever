/**
 * Metadata is saved with the prerendered page. A slow database used to save a
 * "not found" title, with no canonical link, on articles that exist.
 */
const read = jest.fn();
jest.mock("@/lib/pieces", () => ({ getPieceBySlug: read, getAuthorBySlug: read, getSeriesBySlug: read }));
jest.mock("@/lib/prisma", () => ({ prisma: {} }));
jest.mock("@/components/pieces/article-view", () => ({ ArticleView: () => null }));

const routes = ["writing", "blog", "documentary", "authors", "series"];
const props = { params: Promise.resolve({ slug: "x" }) };

describe.each(routes)("/%s/[slug] metadata", (route) => {
  const load = async () => (await import(`@/app/${route}/[slug]/page`)).generateMetadata;

  test("fails when the database read fails, so no wrong title is saved", async () => {
    read.mockRejectedValueOnce(new Error("database is slow"));
    await expect((await load())(props)).rejects.toThrow("database is slow");
  });

  test("says not found only when the item is missing", async () => {
    read.mockResolvedValueOnce(null);
    await expect((await load())(props)).resolves.toEqual({ title: "পাওয়া গেল না" });
  });
});
