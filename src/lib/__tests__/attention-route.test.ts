/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/admin/attention/route";
import { requireAdmin } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getAttentionOverview } from "@/lib/analytics/attention-report";

jest.mock("@/lib/auth", () => {
  const requireAdmin = jest.fn();
  return {
    requireAdmin,
    requirePermission: async (resource: any, action: any) => {
      const admin = await requireAdmin();
      return admin && jest.requireActual("@/lib/permissions").hasPermission(admin.role, resource, action) ? admin : null;
    },
  };
});
jest.mock("@/lib/analytics/attention-report", () => ({
  getAttentionOverview: jest.fn().mockResolvedValue([]),
  getPieceAttention: jest.fn(),
  attentionTotals: jest.fn(() => ({})),
}));

const get = (role: string | null) => {
  (requireAdmin as jest.Mock).mockResolvedValue(role ? { id: "1", role } : null);
  return GET(new NextRequest("http://localhost/api/admin/attention"));
};

beforeEach(() => jest.mocked(getAttentionOverview).mockClear());

test("staff without analytics access cannot read the attention report", async () => {
  expect(hasPermission("CONTENT_WRITER" as any, "analytics", "read")).toBe(false);
  expect((await get("CONTENT_WRITER")).status).toBe(403);
  expect((await get(null)).status).toBe(403);
  expect(getAttentionOverview).not.toHaveBeenCalled();
});

test("an analyst can read it", async () => {
  expect((await get("ANALYST")).status).toBe(200);
});
