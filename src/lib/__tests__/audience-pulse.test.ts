import { GET } from "@/app/api/admin/analytics/pulse/route";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/auth", () => ({ requireAdmin: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: jest.fn(), analyticsEvent: { findFirst: jest.fn() } },
}));

test("anonymous requests never read audience activity", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
  expect(prisma.$queryRaw).not.toHaveBeenCalled();
});

test("the private snapshot uses a shared five-minute window and serializable counts", async () => {
  (requireAdmin as jest.Mock).mockResolvedValue({ id: "admin" });
  const query = prisma.$queryRaw as jest.Mock;
  query.mockResolvedValueOnce([{ sessions: BigInt(2), views: BigInt(3), clicks: BigInt(1), opens: BigInt(0) }])
    .mockResolvedValueOnce([{ id: "p", title: "Piece", views: BigInt(3) }]);
  (prisma.analyticsEvent.findFirst as jest.Mock).mockResolvedValue(null);
  const response = await GET();
  expect(response.headers.get("cache-control")).toContain("no-store");
  const result = await response.json();
  expect(result).toMatchObject({ sessions: 2, views: 3, latest: null, articles: [{ views: 3 }] });
  const [, start, end] = query.mock.calls[0];
  expect(end.getTime() - start.getTime()).toBe(300000);
  expect(query.mock.calls[1].slice(1)).toEqual([start, end]);
});
