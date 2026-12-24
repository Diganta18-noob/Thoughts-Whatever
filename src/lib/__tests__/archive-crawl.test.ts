import robots from "@/app/robots";
import ArchivePage from "@/app/archive/page";
import { GET as revalidate } from "@/app/api/revalidate/route";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

jest.mock("next/cache", () => ({
  ...jest.requireActual("next/cache"),
  revalidatePath: jest.fn(),
}));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    piece: { findMany: jest.fn().mockResolvedValue([]) },
    author: { findMany: jest.fn().mockResolvedValue([]) },
    series: { findMany: jest.fn().mockResolvedValue([]) },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
  },
}));

/** Longest matching rule wins, and allow wins a tie (RFC 9309). */
function crawlable(path: string) {
  const [rule] = [robots().rules].flat();
  const longest = (rules: string | string[] | undefined) =>
    Math.max(-1, ...[rules ?? []].flat().filter((r) => path.startsWith(r)).map((r) => r.length));
  return longest(rule.allow) >= longest(rule.disallow);
}

test("crawlers may read the archive and its pages", () => {
  expect(crawlable("/archive")).toBe(true);
  expect(crawlable("/archive?page=2")).toBe(true);
  expect(crawlable("/writing/sample")).toBe(true);
});

test.each(["kind=BLOG", "author=a&tag=b", "series=s&year=2026", "tag=b&page=2"])(
  "crawlers may not follow the archive filter %s",
  (query) => {
    expect(crawlable(`/archive?${query}`)).toBe(false);
  },
);

test("two differently filtered archive pages load the filter menu once", async () => {
  // The smallest store the real unstable_cache needs outside a Next.js server.
  const entries = new Map<string, unknown>();
  const store = globalThis as { __incrementalCache?: unknown };
  store.__incrementalCache = {
    generateSimpleCacheKey: async (key: string) => key,
    get: async (key: string) =>
      entries.has(key) ? { value: entries.get(key), isStale: false } : null,
    set: async (key: string, value: unknown) => void entries.set(key, value),
  };
  try {
    await ArchivePage({ searchParams: Promise.resolve({ tag: "one" }) });
    await ArchivePage({ searchParams: Promise.resolve({ tag: "two" }) });
  } finally {
    delete store.__incrementalCache;
  }

  expect(prisma.tag.findMany).toHaveBeenCalledTimes(1);
  expect(prisma.author.findMany).toHaveBeenCalledTimes(1);
  expect(prisma.series.findMany).toHaveBeenCalledTimes(1);
  // One for the menu's years, then one per page for its own results.
  expect(prisma.piece.findMany).toHaveBeenCalledTimes(3);
});

test.each(["series", "author"])("a %s refresh also clears the archive menu", async (type) => {
  const original = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "test-only-cron-secret";
  jest.mocked(revalidatePath).mockClear();
  try {
    await revalidate(
      new Request(`http://localhost/api/revalidate?type=${type}`, {
        headers: { authorization: "Bearer test-only-cron-secret" },
      }),
    );
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  }
  expect(revalidatePath).toHaveBeenCalledWith("/archive");
});
