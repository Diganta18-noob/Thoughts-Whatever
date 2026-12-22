/**
 * Runs the built Worker locally against the database in .env, which may be the
 * live one.
 *
 * Does the same two steps as `opennextjs-cloudflare preview`, which cannot be
 * used directly: it stops Wrangler reading .env and relies on the secrets being
 * compiled into the Worker, and strip-env.mjs removes those.
 */
import { spawn, spawnSync } from "node:child_process";

process.loadEnvFile(".env");

// Local Hyperdrive reads its target from here, so the connection string never
// has to be written to wrangler.jsonc.
const target = new URL(process.env.DATABASE_URL);
target.search = "?sslmode=require";
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = target.href;

const OPENNEXT = "node_modules/@opennextjs/cloudflare/dist/cli/index.js";
const WRANGLER = "node_modules/wrangler/bin/wrangler.js";

const populated = spawnSync(process.execPath, [OPENNEXT, "populateCache", "local"], {
  stdio: "inherit",
});
if (populated.status !== 0) process.exit(populated.status ?? 1);

// Without --host, Wrangler presents requests as the live domain, which redirects.
const args = [WRANGLER, "dev", "--env-file", ".env", "--host", "localhost", ...process.argv.slice(2)];
const server = spawn(process.execPath, args, { stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 1));
