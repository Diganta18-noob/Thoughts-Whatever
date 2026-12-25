import { readFileSync } from "node:fs";
import { GET as revalidate } from "@/app/api/revalidate/route";
import { clientIp, isWorkers, runAfterResponse } from "@/lib/runtime";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const contextKey = Symbol.for("__cloudflare-context__");
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function onWorkers(waitUntil = jest.fn()) {
  Object.defineProperty(globalThis, "navigator", {
    value: { userAgent: "Cloudflare-Workers" },
    configurable: true,
  });
  (globalThis as Record<symbol, unknown>)[contextKey] = { env: {}, ctx: { waitUntil } };
  return waitUntil;
}

afterEach(() => {
  if (realNavigator) Object.defineProperty(globalThis, "navigator", realNavigator);
  else delete (globalThis as { navigator?: unknown }).navigator;
  delete (globalThis as Record<symbol, unknown>)[contextKey];
});

test("on Workers a forged X-Forwarded-For cannot change the client IP", () => {
  const headers = new Headers({ "x-forwarded-for": "1.1.1.1, 9.9.9.9", "cf-connecting-ip": "9.9.9.9" });
  expect(clientIp(headers)).toBe("1.1.1.1");
  onWorkers();
  expect(isWorkers()).toBe(true);
  expect(clientIp(headers)).toBe("9.9.9.9");
  expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1" }))).toBeUndefined();
});

test("background work is handed to the Workers runtime and never rejects", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const waitUntil = onWorkers();
  runAfterResponse(Promise.reject(new Error("audit failed")));
  await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
  error.mockRestore();
});

test("the cache can only be cleared with the secret, sent as a header", async () => {
  const original = process.env.CRON_SECRET;
  const call = (query = "", authorization?: string) =>
    revalidate(
      new Request(`http://localhost/api/revalidate?type=rachana${query}`, {
        headers: authorization ? { authorization } : {},
      }),
    );
  try {
    delete process.env.CRON_SECRET;
    expect((await call("", "Bearer undefined")).status).toBe(401);
    process.env.CRON_SECRET = "test-only-cron-secret";
    expect((await call()).status).toBe(401);
    expect((await call("", "Bearer wrong")).status).toBe(401);
    expect((await call("&secret=test-only-cron-secret")).status).toBe(401);
    expect((await call("", "Bearer test-only-cron-secret")).status).toBe(200);
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  }
});

test("Cloudflare publishes on the same schedule as Vercel", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8"));
  expect(readFileSync("wrangler.jsonc", "utf8")).toContain(`"crons": ["${crons[0].schedule}"]`);
});

test("the Worker stores pages for free, without a payment card or an extra database", () => {
  const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
  expect(config).not.toHaveProperty("r2_buckets");
  expect(config).not.toHaveProperty("d1_databases");
  expect(config.kv_namespaces.map((kv: { binding: string }) => kv.binding)).toEqual(["NEXT_INC_CACHE_KV"]);

  // A class that is bound but not exported, or never migrated, makes the deploy fail.
  const classes = config.durable_objects.bindings.map((item: { class_name: string }) => item.class_name).sort();
  const exported = readFileSync("cloudflare/worker.mjs", "utf8").match(/export \{([^}]*)\} from/)![1];
  expect(classes).toEqual(["DOQueueHandler", "DOShardedTagCache"]);
  expect(exported.split(",").map((name) => name.trim()).sort()).toEqual(classes);
  expect(config.migrations.flatMap((step: { new_sqlite_classes: string[] }) => step.new_sqlite_classes).sort()).toEqual(classes);
  expect(config.services).toEqual([{ binding: "WORKER_SELF_REFERENCE", service: config.name }]);
});
