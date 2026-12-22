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
const CACHE_BUCKET = "thoughts-whatever-next-cache";
const TAG_DATABASE = "thoughts-whatever-tag-cache";
const HYPERDRIVE = "thoughts-whatever-db";

const UUID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/;
const HEX_ID = /\b[0-9a-f]{32}\b/;

let env = parseEnv(readFileSync(".env", "utf8"));

/** Runs Wrangler quietly. Pass `input` to send data without it appearing in the arguments. */
function wrangler(args, { input } = {}) {
  const result = spawnSync(process.execPath, [WRANGLER, ...args], {
    encoding: "utf8",
    input: input ?? "",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false", NO_COLOR: "1" },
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
const whoami = must("Cloudflare login", wrangler(["whoami"]));
// R2_ACCOUNT_ID is the account the site's backups already live in.
if (env.R2_ACCOUNT_ID && !whoami.includes(env.R2_ACCOUNT_ID)) {
  console.error("This login is for a different Cloudflare account from the one in .env.");
  console.error("Run `npx wrangler logout`, then run this command again with the right account.");
  process.exit(1);
}
console.log("Logged in to Cloudflare.");

// 2. Page cache
const bucket = wrangler(["r2", "bucket", "create", CACHE_BUCKET]);
if (!bucket.ok && !/already (exists|own)/i.test(bucket.output)) must("Creating the page cache", bucket);
console.log("Page cache ready.");

// 3. Revalidation records
let tagId = listedId(must("Listing D1 databases", wrangler(["d1", "list"])), TAG_DATABASE, UUID);
if (!tagId) {
  const output = must("Creating the D1 database", wrangler(["d1", "create", TAG_DATABASE]));
  tagId = createdId("The D1 database", output, UUID);
}
console.log("Revalidation records ready.");

// 4. Database connection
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

// 5. Record the ids, which are not secret
const config = readFileSync(CONFIG, "utf8");
const updated = config
  .replace(/("database_id":\s*")[^"]*(")/, `$1${tagId}$2`)
  .replace(/("binding":\s*"HYPERDRIVE",\s*"id":\s*")[^"]*(")/, `$1${hyperdriveId}$2`);
if (!updated.includes(tagId) || !updated.includes(hyperdriveId)) {
  console.error(`Could not write the ids to ${CONFIG}.`);
  process.exit(1);
}
if (updated !== config) writeFileSync(CONFIG, updated);

// 6. Secrets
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
