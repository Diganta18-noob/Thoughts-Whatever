import { POST } from "@/app/api/admin/developer/webhooks/route";
import { isPublicHttpsUrl } from "@/lib/public-url";

const findUnique = jest.fn();
const create = jest.fn();
jest.mock("@/lib/prisma", () => ({
  prisma: {
    webhook: { findUnique: () => findUnique(), create: (args: unknown) => create(args) },
    webhookDelivery: { create: async ({ data }: { data: unknown }) => data },
    auditLog: { create: async () => ({}) },
  },
}));
jest.mock("@/lib/auth", () => ({ requireAdmin: async () => ({ id: "a", email: "a@b.c", role: "SUPER_ADMIN" }) }));

const post = async (body: unknown) => {
  const res = await POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};

const originalFetch = global.fetch;
const fetchMock = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock;
  create.mockImplementation(async ({ data }) => ({ id: "w", ...data }));
});
afterEach(() => { global.fetch = originalFetch; });

test.each([
  "http://example.com", "https://localhost/x", "https://localhost./x", "https://127.0.0.1", "https://2130706433",
  "https://0x7f.1", "https://10.0.0.5", "https://169.254.169.254/latest", "https://[::1]", "https://[::ffff:10.0.0.1]",
  "https://db.internal", "https://printer", "https://me:pw@example.com", "file:///etc/passwd", "nonsense", null,
])("refuses %s", (url) => expect(isPublicHttpsUrl(url)).toBe(false));

test.each(["https://example.com/hook?x=1", "https://hooks.example.co.in:8443/a", "https://উদাহরণ.com"])(
  "accepts %s", (url) => expect(isPublicHttpsUrl(url)).toBe(true));

test("a webhook with a private address is neither saved nor called", async () => {
  expect((await post({ name: "n", url: "https://10.0.0.5", events: ["e"] })).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  findUnique.mockResolvedValue({ id: "w", url: "http://localhost:3000", secret: "s" });
  expect((await post({ action: "test", webhookId: "w" })).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a redirect is reported as a failure and not followed", async () => {
  findUnique.mockResolvedValue({ id: "w", url: "https://example.com/hook", secret: "s" });
  fetchMock.mockResolvedValue(new Response(null, { status: 302, headers: { location: "http://10.0.0.5" } }));
  const { body } = await post({ action: "test", webhookId: "w" });
  expect(body).toMatchObject({ ok: false, delivery: { status: "FAILED", statusCode: 302 } });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual", signal: expect.any(AbortSignal) });
});

test("a public address is still saved", async () => {
  expect((await post({ name: "n", url: "https://example.com", events: ["e"] })).body.ok).toBe(true);
});
