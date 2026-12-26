/** On Cloudflare the backups live in the site's own KV store, beside the rendered pages. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const send = jest.fn();
jest.mock("@aws-sdk/client-s3", () => {
  const command = class {};
  return {
    S3Client: class { send = send; },
    ListObjectsV2Command: command, DeleteObjectCommand: command, PutObjectCommand: command, GetObjectCommand: command,
  };
});
jest.mock("@/lib/prisma", () => ({ prisma: {} }));
jest.mock("@/lib/automation/notifications/logger", () => ({ writeLog: jest.fn() }));

import { pruneOldR2Backups } from "@/lib/automation/backup/engine";
import { cleanupLocalAndR2Backups, downloadBackupFromR2, listR2Backups, uploadFileToR2 } from "@/lib/system/backup/storage";
import { checkHealth } from "@/lib/system/health";

const contextKey = Symbol.for("__cloudflare-context__");
const DAY = 864e5;
type Entry = { value: Uint8Array; metadata?: { uploaded: string } };
let store: Map<string, Entry>;
let dir: string;

/** Lists two keys at a time, because the real store also answers in pages. */
const kv = {
  put: async (key: string, value: Uint8Array, options?: { metadata?: { uploaded: string } }) => {
    store.set(key, { value: new Uint8Array(value), metadata: options?.metadata });
  },
  get: async (key: string) => {
    const found = store.get(key);
    return found ? new Uint8Array(found.value).buffer : null;
  },
  delete: async (key: string) => void store.delete(key),
  list: async ({ prefix = "", cursor }: { prefix?: string; cursor?: string }) => {
    const names = [...store.keys()].filter((name) => name.startsWith(prefix)).sort();
    const start = Number(cursor ?? 0);
    const keys = names.slice(start, start + 2).map((name) => ({ name, metadata: store.get(name)!.metadata }));
    return start + 2 < names.length ? { keys, list_complete: false, cursor: String(start + 2) } : { keys, list_complete: true };
  },
};

function add(key: string, ageInDays: number, value = "{}") {
  store.set(key, { value: Buffer.from(value), metadata: { uploaded: new Date(Date.now() - ageInDays * DAY).toISOString() } });
}

beforeEach(() => {
  send.mockClear();
  store = new Map();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "tw-kv-"));
  (globalThis as Record<symbol, unknown>)[contextKey] = { env: { NEXT_INC_CACHE_KV: kv }, ctx: { waitUntil: jest.fn() } };
  // The old keys may still be set. They must not be used there.
  Object.assign(process.env, { R2_ACCOUNT_ID: "a", R2_ACCESS_KEY_ID: "b", R2_SECRET_ACCESS_KEY: "c", R2_BACKUP_BUCKET_NAME: "d" });
});

afterEach(() => {
  expect(send).not.toHaveBeenCalled();
  delete (globalThis as Record<symbol, unknown>)[contextKey];
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a stored backup is listed and comes back byte for byte", async () => {
  const bytes = Buffer.from([0, 255, 31, 139, 8, 200]);
  fs.writeFileSync(path.join(dir, "database.json.gz"), bytes);
  fs.writeFileSync(path.join(dir, "content.tar.gz"), bytes);
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ backupId: "backup_1" }));
  for (const file of fs.readdirSync(dir)) expect(await uploadFileToR2(path.join(dir, file), `backup_1/${file}`)).toBe(true);

  expect([...store.keys()].every((key) => key.startsWith("backups/"))).toBe(true);
  expect(await listR2Backups()).toEqual([{ backupId: "backup_1" }]);

  const restored = path.join(dir, "restored");
  expect(await downloadBackupFromR2("backup_1", restored)).toBe(true);
  expect(fs.readdirSync(restored).sort()).toEqual(["content.tar.gz", "database.json.gz", "manifest.json"]);
  expect(fs.readFileSync(path.join(restored, "database.json.gz")).equals(bytes)).toBe(true);
  expect(await downloadBackupFromR2("backup_missing", path.join(dir, "none"))).toBe(false);
});

test("old backups are removed, and the rendered pages beside them never are", async () => {
  add("incremental-cache/build/page.cache", 90);
  add("backups/backup_old/database.json.gz", 40);
  add("backups/backup_old/manifest.json", 40);
  add("backups/backup_new/manifest.json", 1);
  add("backups/auto-backups/database-latest.json", 40);
  store.set("backups/backup_undated/manifest.json", { value: Buffer.from("{}") });

  expect((await cleanupLocalAndR2Backups(30)).r2Cleaned).toBe(2);
  expect([...store.keys()].sort()).toEqual([
    "backups/auto-backups/database-latest.json",
    "backups/backup_new/manifest.json",
    "backups/backup_undated/manifest.json",
    "incremental-cache/build/page.cache",
  ]);

  expect(await pruneOldR2Backups()).toBe(1);
  expect(store.has("incremental-cache/build/page.cache")).toBe(true);
});

test("a failed save is reported, so the nightly job can raise the alarm", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const put = jest.spyOn(kv, "put").mockRejectedValue(new Error("limit reached"));
  fs.writeFileSync(path.join(dir, "manifest.json"), "{}");
  expect(await uploadFileToR2(path.join(dir, "manifest.json"), "backup_1/manifest.json")).toBe(false);
  put.mockRestore();
  error.mockRestore();
});

test("the health page checks the store that is really used", async () => {
  expect((await checkHealth()).checks.r2Connectivity).toMatchObject({ passed: true });
  const list = jest.spyOn(kv, "list").mockRejectedValue(new Error("unreachable"));
  expect((await checkHealth()).checks.r2Connectivity).toMatchObject({ passed: false });
  list.mockRestore();
});
