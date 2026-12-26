import { existsSync, readFileSync, readdirSync } from "node:fs";

const mockDeleteEvents = jest.fn();
const mockDeleteTokens = jest.fn();
jest.mock("@/lib/prisma", () => ({
  prisma: {
    analyticsEvent: { deleteMany: (...args: unknown[]) => mockDeleteEvents(...args) },
    refreshToken: { deleteMany: (...args: unknown[]) => mockDeleteTokens(...args) },
  },
}));

import { GET } from "@/app/api/cron/cleanup/route";

const DAY = 24 * 60 * 60 * 1000;
const previous = process.env.CRON_SECRET;
const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/cleanup", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  process.env.CRON_SECRET = "cron-secret";
  mockDeleteEvents.mockReset().mockResolvedValue({ count: 3 });
  mockDeleteTokens.mockReset().mockResolvedValue({ count: 2 });
});
afterAll(() => {
  if (previous === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = previous;
});

test.each([undefined, "Bearer wrong"])("deletes nothing for authorization %s", async (authorization) => {
  expect((await run(authorization)).status).toBe(401);
  expect(mockDeleteEvents).not.toHaveBeenCalled();
  expect(mockDeleteTokens).not.toHaveBeenCalled();
});

test("deletes visitor events only once they are over 400 days old", async () => {
  const response = await run("Bearer cron-secret");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true, deletedAnalyticsCount: 3, deletedTokensCount: 2 });
  const cutoff = mockDeleteEvents.mock.calls[0][0].where.createdAt.lt.getTime();
  expect(Math.round((Date.now() - cutoff) / DAY)).toBe(400);
});

test("a failed cleanup is reported to the scheduler", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  mockDeleteEvents.mockRejectedValue(new Error("database down"));
  expect((await run("Bearer cron-secret")).status).toBe(500);
  error.mockRestore();
});

test("the Worker runs every nightly job, with cleanup after the backup", () => {
  const worker = readFileSync("cloudflare/worker.mjs", "utf8");
  const jobs: string[] = JSON.parse(worker.match(/for \(const job of (\[.*?\])\)/)![1]);
  const routes = readdirSync("src/app/api/cron").filter((name) => existsSync(`src/app/api/cron/${name}/route.ts`));
  expect([...jobs].sort()).toEqual(routes.sort());
  expect(jobs.indexOf("cleanup")).toBeGreaterThan(jobs.indexOf("backup"));
});
