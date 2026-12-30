import { NextRequest } from "next/server";
import { GET } from "@/app/api/admin/security/route";
import { POST as login } from "@/app/api/admin/login/route";

const create = jest.fn();
const findUnique = jest.fn();
jest.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": "test" }) }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    auditLog: { create: (args: unknown) => create(args), count: async () => 0, findMany: async () => [] },
    adminUser: { findUnique: (args: unknown) => findUnique(args), count: async () => 1 },
    refreshToken: {
      findMany: async () =>
        ["here", "elsewhere"].map((id) => ({ id, adminUser: { email: "a@b.c", role: "SUPER_ADMIN" } })),
    },
  },
}));
jest.mock("@/lib/auth", () => ({
  readSession: async () => ({ sub: "admin", email: "", sid: "here" }),
  requireAdmin: async () => ({ id: "admin", role: "SUPER_ADMIN" }),
  hashPassword: async () => "hash",
  verifyPassword: async () => false,
}));

beforeEach(() => {
  create.mockReset();
  findUnique.mockReset();
});

test.each([
  ["a known", { id: "admin-1", passwordHash: "x" }, "admin-1"],
  ["an unknown", null, undefined],
])("a failed sign-in with %s email is recorded and answered the same way", async (_name, admin, adminId) => {
  findUnique.mockResolvedValue(admin);
  const response = await login(
    new NextRequest("http://localhost/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ email: "Who@Example.com", password: "not-the-password" }),
    }),
  );
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ ok: false, error: "Invalid email or password." });
  await new Promise((resolve) => setImmediate(resolve));
  expect(create.mock.calls[0][0].data).toMatchObject({
    action: "admin.login_failed",
    adminId,
    adminEmail: "who@example.com",
    severity: "warning",
  });
  expect(JSON.stringify(create.mock.calls)).not.toContain("not-the-password");
});

test("only the session making the request is marked as this device", async () => {
  const { activeSessions } = await (await GET()).json();
  expect(activeSessions.map((s: { id: string; isCurrent: boolean }) => [s.id, s.isCurrent])).toEqual([
    ["here", true],
    ["elsewhere", false],
  ]);
});
