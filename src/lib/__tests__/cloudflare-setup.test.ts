/** Setup uploads private values, so it must refuse any account but the site's own. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ACCOUNT = "a".repeat(32);
let dir: string;

/** Runs setup against a stand-in Wrangler that records every command it gets. */
function setup(signedInTo: string, accountId = ACCOUNT) {
  const bin = path.join(dir, "node_modules/wrangler/bin");
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, "wrangler.js"), `
    const args = process.argv.slice(2).join(" ");
    require("fs").appendFileSync("calls.txt", args + "|" + process.env.CLOUDFLARE_ACCOUNT_ID + "\\n");
    if (args === "whoami") console.log("Account ID ${signedInTo}");
    if (args === "kv namespace list") console.log(JSON.stringify([{ title: "thoughts-whatever-next-cache", id: "${"b".repeat(32)}" }]));
    if (args === "hyperdrive list") console.log("${"c".repeat(32)} thoughts-whatever-db");
  `);
  fs.writeFileSync(path.join(dir, "calls.txt"), "");
  fs.writeFileSync(path.join(dir, ".env"), 'CRON_SECRET="test-only"\n');
  fs.writeFileSync(path.join(dir, "wrangler.jsonc"), `{ "account_id": "${accountId}",
    "kv_namespaces": [{ "binding": "NEXT_INC_CACHE_KV", "id": "" }], "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "" }] }`);
  const { status } = spawnSync(process.execPath, [path.resolve("cloudflare/setup.mjs")], { cwd: dir, encoding: "utf8" });
  return { status, calls: fs.readFileSync(path.join(dir, "calls.txt"), "utf8").trim().split("\n") };
}

beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "tw-setup-")); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

test("stops before touching anything when signed in to another account", () => {
  const { status, calls } = setup("d".repeat(32));
  expect(status).toBe(1);
  expect(calls.every((call) => call.startsWith("whoami"))).toBe(true);
});

test("stops when no account is named", () => {
  const { status, calls } = setup(ACCOUNT, "");
  expect(status).toBe(1);
  expect(calls).toEqual([""]);
});

test("on the right account, uploads the secrets to that account only", () => {
  const { status, calls } = setup(ACCOUNT);
  expect(status).toBe(0);
  expect(calls).toContain(`secret bulk|${ACCOUNT}`);
});
