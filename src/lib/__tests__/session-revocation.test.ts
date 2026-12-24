import jwt from "jsonwebtoken";

const jar = new Map<string, string>();
const sessions = new Map<string, { revoked: boolean; expiresAt: Date; adminUserId: string }>();

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    adminUser: {
      findUnique: async () => ({ id: "u", email: "a@example.com", nameBn: null, role: "ADMIN", status: "active" }),
      update: async () => ({}),
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const id = `s${sessions.size + 1}`;
        sessions.set(id, { revoked: false, expiresAt: data.expiresAt, adminUserId: data.adminUserId });
        return { id };
      },
      findFirst: async ({ where }: any) => {
        const s = sessions.get(where.id);
        return s && !s.revoked && s.adminUserId === where.adminUserId && s.expiresAt > where.expiresAt.gt ? { id: where.id } : null;
      },
      update: async ({ where }: any) => { sessions.get(where.id)!.revoked = true; },
    },
  },
}));

import { clearAuthCookies, invalidateAdminCache, issueAuthCookies, requireAdmin } from "@/lib/auth";

beforeEach(async () => {
  process.env.AUTH_SECRET = "test-only-session-secret-32-bytes-long";
  jar.clear(); sessions.clear(); invalidateAdminCache();
  await issueAuthCookies("u", "a@example.com", { role: "ADMIN" });
});

const keepOnly = (name: string) => { for (const key of [...jar.keys()]) if (key !== name) jar.delete(key); };

test.each(["tw_access", "tw_refresh"])("a live session works with only the %s cookie", async (name) => {
  keepOnly(name);
  expect((await requireAdmin())?.id).toBe("u");
});

test.each(["tw_access", "tw_refresh"])("a copied %s cookie stops working once the session is revoked", async (name) => {
  keepOnly(name);
  sessions.get("s1")!.revoked = true;
  expect(await requireAdmin()).toBeNull();
});

test("a copied cookie stops working after logout, even if it was used just before", async () => {
  const copy = new Map(jar);
  expect(await requireAdmin()).not.toBeNull();
  await clearAuthCookies();
  for (const [name, value] of copy) jar.set(name, value);
  expect(await requireAdmin()).toBeNull();
});

test("logging out of one session leaves another signed in", async () => {
  const first = new Map(jar);
  await issueAuthCookies("u", "a@example.com", { role: "ADMIN" });
  await clearAuthCookies();
  for (const [name, value] of first) jar.set(name, value);
  expect(await requireAdmin()).not.toBeNull();
});

test("the old session cookie, which cannot be revoked, is no longer accepted", async () => {
  jar.clear();
  jar.set("tw_session", jwt.sign({ sub: "u", email: "a@example.com" }, process.env.AUTH_SECRET!));
  expect(await requireAdmin()).toBeNull();
});
