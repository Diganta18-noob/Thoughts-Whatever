import { GET } from "@/app/api/admin/instagram/live/route";
import { requirePermission } from "@/lib/auth";
import { getInstagramLiveData } from "@/lib/instagram/data";

jest.mock("@/lib/auth", () => ({
  requirePermission: jest.fn(),
}));

jest.mock("@/lib/instagram/data", () => ({
  getInstagramLiveData: jest.fn(),
}));

describe("GET /api/admin/instagram/live", () => {
  it("returns 401 when signed out or lacking analytics:read permission", async () => {
    (requirePermission as jest.Mock).mockResolvedValueOnce(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 200 with Cache-Control: private, no-store when authorized", async () => {
    (requirePermission as jest.Mock).mockResolvedValueOnce({ id: "admin-1", role: "ADMIN" });
    (getInstagramLiveData as jest.Mock).mockResolvedValueOnce({ kind: "instagram-live", views: 100 });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
