/**
 * OpenNext copies every value from .env into the Worker's source. Secrets belong
 * in Wrangler secrets, so keep only the NEXT_PUBLIC_ values, which are already
 * visible in the browser bundle.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const file = resolve(".open-next/cloudflare/next-env.mjs");
const modes = await import(pathToFileURL(file).href);

const secrets = new Set();
const output = Object.entries(modes).map(([mode, values]) => {
  const kept = Object.fromEntries(
    Object.entries(values).filter(([key]) => key.startsWith("NEXT_PUBLIC_") || void secrets.add(key)),
  );
  return `export const ${mode} = ${JSON.stringify(kept)};\n`;
});
writeFileSync(file, output.join(""));

const written = readFileSync(file, "utf8");
for (const key of secrets) {
  if (written.includes(`"${key}"`)) throw new Error(`${key} is still in ${file}`);
}
console.log(`Removed ${secrets.size} private values from the Worker source.`);
