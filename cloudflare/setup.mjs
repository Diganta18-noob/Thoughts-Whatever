/**
 * One-time Cloudflare setup, run by the account owner: `npm run cf:setup`.
 *
 * Logs in, creates the storage and database connection, writes their ids to
 * wrangler.jsonc, and uploads the private values from .env as Worker secrets.
 * Credentials go straight from .env to Cloudflare and are never printed.
 * Does not deploy. Safe to run again: existing resources are reused.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const WRANGLER = "node_modules/wrangler/bin/wrangler.js";
const CONFIG = "wrangler.jsonc";
const PAGE_STORE = "thoughts-whatever-next-cache";
const HYPERDRIVE = "thoughts-whatever-db";

const HEX_ID = /\b[0-9a-f]{32}\b/;

let env = parseEnv(readFileSync(".env", "utf8"));

// Not secret. Naming the account keeps private values out of any other one.
const ACCOUNT_ID = readFileSync(CONFIG, "utf8").match(/"account_id":\s*"([0-9a-f]{32})"/)?.[1];
if (!ACCOUNT_ID) {
  console.error(`Add the site's "account_id" to ${CONFIG} first.`);
  process.exit(1);
}

/** Runs Wrangler quietly. Pass `input` to send data without it appearing in the arguments. */
function wrangler(args, { input } = {}) {
  const result = spawnSync(process.execPath, [WRANGLER, ...args], {
    encoding: "utf8",
    input: input ?? "",
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false", NO_COLOR: "1" },
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** Removes every private value from text before it is shown. */
function redact(text) {
  const database = [env.DATABASE_URL, env.DIRECT_URL].filter(Boolean).map((url) => new URL(url).password);
  return [...Object.values(env), ...database, ...database.map(decodeURIComponent)]
    .filter((value) => value && value.length >= 8)
    .sort((a, b) => b.length - a.length)
    .reduce((result, value) => result.replaceAll(value, "[hidden]"), text);
}

function must(label, result) {
  if (result.ok) return result.output;
  console.error(`\n${label} failed:\n${redact(result.output).trim()}`);
  process.exit(1);
}

/** The id on the line of a Wrangler listing that names this exact resource. */
function listedId(listing, name, pattern) {
  const line = listing.split("\n").find((row) => row.split(/[\s│|]+/).includes(name));
  return line?.match(pattern)?.[0];
}

function createdId(label, output, pattern) {
  const id = output.match(pattern)?.[0];
  if (id) return id;
  console.error(`\n${label} was created, but its id could not be read. Run this command again.`);
  process.exit(1);
}

// 1. Log in
if (!wrangler(["whoami"]).ok) {
  console.log("Opening your browser to log in to Cloudflare. Click Allow there.");
  spawnSync(process.execPath, [WRANGLER, "login"], { stdio: "inherit" });
}
if (!must("Cloudflare login", wrangler(["whoami"])).includes(ACCOUNT_ID)) {
  console.error(`This sign-in cannot reach the account named in ${CONFIG}. Nothing was changed.`);
  process.exit(1);
}
console.log("Logged in to Cloudflare.");

// 2. Page store
const stores = JSON.parse(must("Listing KV namespaces", wrangler(["kv", "namespace", "list"])));
let storeId = stores.find((store) => store.title === PAGE_STORE)?.id;
if (!storeId) {
  const output = must("Creating the page store", wrangler(["kv", "namespace", "create", PAGE_STORE]));
  storeId = createdId("The page store", output, HEX_ID);
}
console.log("Page store ready.");

// 3. Connection to the existing database
let hyperdriveId = listedId(must("Listing Hyperdrive", wrangler(["hyperdrive", "list"])), HYPERDRIVE, HEX_ID);
if (!hyperdriveId) {
  // DATABASE_URL uses Supabase's transaction pooler, which must not sit behind
  // a second pooler. DIRECT_URL is a session connection.
  const target = new URL(env.DIRECT_URL);
  target.search = "";
  const output = must(
    "Creating the database connection",
    wrangler([
      "hyperdrive",
      "create",
      HYPERDRIVE,
      `--connection-string=${target.href}`,
      "--caching-disabled",
      // Leave some of Supabase's session connections for scripts and migrations.
      "--origin-connection-limit=10",
    ]),
  );
  hyperdriveId = createdId("The database connection", output, HEX_ID);
}
console.log("Database connection ready.");

// 4. Record the ids, which are not secret
const config = readFileSync(CONFIG, "utf8");
const updated = config
  .replace(/("binding":\s*"NEXT_INC_CACHE_KV",\s*"id":\s*")[^"]*(")/, `$1${storeId}$2`)
  .replace(/("binding":\s*"HYPERDRIVE",\s*"id":\s*")[^"]*(")/, `$1${hyperdriveId}$2`);
if (!updated.includes(storeId) || !updated.includes(hyperdriveId)) {
  console.error(`Could not write the ids to ${CONFIG}.`);
  process.exit(1);
}
if (updated !== config) writeFileSync(CONFIG, updated);

// 5. Secrets
if (!env.CRON_SECRET) {
  appendFileSync(".env", `\nCRON_SECRET="${randomBytes(32).toString("base64url")}"\n`);
  env = parseEnv(readFileSync(".env", "utf8"));
  console.log("Added a new CRON_SECRET to .env.");
}
// Hyperdrive replaces the database URLs, and NEXT_PUBLIC_ values are built in.
const secrets = Object.fromEntries(
  Object.entries(env).filter(
    ([key, value]) => value && !key.startsWith("NEXT_PUBLIC_") && key !== "DATABASE_URL" && key !== "DIRECT_URL",
  ),
);
must("Uploading the secrets", wrangler(["secret", "bulk"], { input: JSON.stringify(secrets) }));
console.log(`Uploaded ${Object.keys(secrets).length} secrets: ${Object.keys(secrets).join(", ")}`);

console.log("\nSetup finished. Nothing has been deployed yet.");
