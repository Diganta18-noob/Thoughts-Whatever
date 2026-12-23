import fs from "node:fs";
import path from "node:path";

/** Calls every admin route that changes something as a view-only account. */
let role = "VIEWER";
const touched: string[] = [];

jest.mock("@/lib/auth", () => {
  const admin = () => ({ id: "a", email: "a@example.com", nameBn: null, role, status: "active" });
  return {
    requireAdmin: async () => admin(),
    requirePermission: async (resource: never, action: never) =>
      jest.requireActual("@/lib/permissions").hasPermission(role, resource, action) ? admin() : null,
    hashPassword: async () => "hash",
    verifyPassword: async () => true,
    invalidateAdminCache: jest.fn(),
    issueAuthCookies: jest.fn(),
  };
});
jest.mock("@/lib/prisma", () => {
  const model = (name: string) =>
    new Proxy({}, { get: (_t, method: string) => async () => { touched.push(`${name}.${method}`); return null; } });
  return { prisma: new Proxy({}, { get: (_t, name: string) => (name.startsWith("$") ? async () => touched.push(name) : model(name)) }) };
});
const forbidden = (name: string) => async () => { touched.push(name); return {}; };
jest.mock("@/lib/system/backup/orchestrator", () => ({ createBackup: forbidden("createBackup") }));
jest.mock("@/lib/system/restore/orchestrator", () => ({ restoreBackup: forbidden("restoreBackup") }));
jest.mock("@/lib/system/maintenance/orchestrator", () => ({ runMaintenance: forbidden("runMaintenance") }));
jest.mock("@/lib/automation/pipeline", () => ({ runMasterPipeline: forbidden("runMasterPipeline"), isPipelineRunning: () => false }));
jest.mock("../../../../../scripts/sync-instagram-reels", () => ({ autoMatchAndSyncReels: forbidden("syncReels") }));

const root = path.join(process.cwd(), "src/app/api/admin");
// Signing in and out, and things an account does only to itself.
const OWN_ACCOUNT = new Set([
  "login POST", "logout POST", "refresh POST", "forgot-password POST", "reset-password POST",
  "settings POST", "dashboard/widgets POST", "notifications PUT", "notifications DELETE",
]);

const routes = fs
  .readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((file) => path.basename(file) === "route.ts")
  .flatMap((file) => {
    const name = path.dirname(file).replace(/\\/g, "/");
    const source = fs.readFileSync(path.join(root, file), "utf8");
    return [...source.matchAll(/export async function (POST|PUT|PATCH|DELETE)\b/g)].map((m) => [`${name} ${m[1]}`, file, m[1]] as const);
  })
  .filter(([name]) => !OWN_ACCOUNT.has(name));

const PRIVATE_READS = [
  "backup GET", "exports GET", "developer/keys GET", "developer/webhooks GET", "subscribers GET",
  "audit-log GET", "security GET", "reference/claims GET", "settings GET", "team GET", "prompts GET", "prompts/[id] GET",
].map((name) => [name, path.join(name.split(" ")[0], "route.ts"), "GET"] as const);

function call(file: string, method: string, body: unknown = {}) {
  const handler = require(path.join(root, file))[method];
  const { NextRequest } = require("next/server");
  const request = new NextRequest("http://localhost/api/admin/x?id=x", {
    method,
    ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
  });
  return handler(request, { params: Promise.resolve({ id: "x" }) }) as Promise<Response>;
}

beforeEach(() => { role = "VIEWER"; touched.length = 0; });

test("the scan finds the admin routes", () => expect(routes.length).toBeGreaterThan(40));

test.each([...routes, ...PRIVATE_READS])("%s refuses a view-only account", async (_name, file, method) => {
  const response = await call(file, method);
  expect(response.status).toBe(403);
  expect(touched).toEqual([]);
});

test.each(["addAdmin", "exportData"])("settings %s refuses a view-only account", async (action) => {
  const response = await call("settings/route.ts", "POST", { action, email: "n@example.com", newPassword: "longenough1" });
  expect(response.status).toBe(403);
  expect(touched).toEqual([]);
});

test.each(["SUBSCRIBERS", "AUDIT_LOGS"])("an editor cannot export %s, which holds personal details", async (entityType) => {
  role = "EDITOR";
  expect((await call("exports/route.ts", "POST", { entityType })).status).toBe(403);
  expect(touched).toEqual([]);
});

test("only a super admin can restore a backup", async () => {
  role = "ADMIN";
  expect((await call("restore/route.ts", "POST", { backupId: "b" })).status).toBe(403);
  role = "SUPER_ADMIN";
  expect((await call("restore/route.ts", "POST", { backupId: "b" })).status).toBe(200);
});
