/**
 * Read-only SEO check of every page in the sitemap, plus the internal links
 * between them. Exits 1 when it finds an error.
 *
 *   npm run seo:crawl                            the live site
 *   npm run seo:crawl -- http://localhost:3000   a local server
 *   npm run seo:crawl -- --json report.json      also save the details
 */
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json");
const jsonPath = jsonAt < 0 ? null : args.splice(jsonAt, 2)[1];
const base = new URL(args[0] ?? "https://www.thoughtswhatever.in").origin;
const local = /\/\/(localhost|127\.0\.0\.1)/.test(base);
const WORKERS = 6;
// The old Vercel deployment. Left public, it competes with the real site.
const OLD_HOSTS = ["https://thoughts-whatever.vercel.app/"];
const TEMPLATE = /পড়ুন সম্পূর্ণ পাঠ ও বিশ্লেষণ|^Read .+ part of .+ on Thoughts Whatever/su;

const findings = [];
const report = (level, page, message) => findings.push({ level, page, message });

const unescape = (text = "") =>
  text.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const readable = (path) => { try { return decodeURI(path); } catch { return path; } };
const pathOf = (href) => { const url = new URL(href, base); return readable(url.pathname.replace(/(.)\/$/, "$1") + url.search); };

async function get(url) {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

async function each(items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let item; (item = queue.shift()) !== undefined;) await work(item);
  }));
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key.toLowerCase(), unescape(value)]));
}

function inspect(body) {
  const tags = (name) => [...body.matchAll(new RegExp(`<${name}\\s[^>]*>`, "gi"))].map(([tag]) => attributes(tag));
  const meta = Object.fromEntries(tags("meta").map((tag) => [tag.name ?? tag.property, tag.content]));
  const schema = [];
  let badSchema = 0;
  for (const [, json] of body.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    try { schema.push(JSON.parse(json)["@type"]); } catch { badSchema += 1; }
  }
  const visible = body.replace(/<(script|style)\b.*?<\/\1>/gs, "");
  return {
    title: unescape(body.match(/<title>(.*?)<\/title>/s)?.[1]),
    description: meta.description ?? "",
    robots: meta.robots ?? "",
    canonical: tags("link").find((tag) => tag.rel === "canonical")?.href,
    ogUrl: meta["og:url"],
    ogImage: meta["og:image"],
    h1: (visible.match(/<h1[\s>]/g) ?? []).length,
    missingAlt: tags("img").filter((tag) => !("alt" in tag)).length,
    schema,
    badSchema,
    links: [...visible.matchAll(/<a\s[^>]*href="([^"#]+)/g)].map(([, href]) => unescape(href)),
  };
}

const robots = await get(`${base}/robots.txt`);
if (robots.status !== 200) report("error", "/robots.txt", `returned ${robots.status}`);
const sitemap = await get(`${base}/sitemap.xml`);
if (sitemap.status !== 200) throw new Error(`Sitemap returned ${sitemap.status}`);
const paths = [...sitemap.body.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => pathOf(unescape(loc)));
if (!paths.length) throw new Error("The sitemap is empty");

const pages = [];
const linkedFrom = new Map();
await each(paths, async (path) => {
  let response;
  try { response = await get(base + encodeURI(path)); }
  catch (error) { return report("error", path, `could not be fetched: ${error.message}`); }
  if (response.status !== 200) return report("error", path, `is in the sitemap but returned ${response.status}`);

  const page = { path, ...inspect(response.body) };
  pages.push(page);
  for (const href of page.links) {
    if (/^(mailto|tel|javascript):/i.test(href)) continue;
    let url;
    try { url = new URL(href, base + encodeURI(path)); } catch { report("error", path, `has an invalid link: ${href}`); continue; }
    if (url.origin !== base) continue;
    const target = pathOf(url.href);
    if (!linkedFrom.has(target)) linkedFrom.set(target, new Set());
    if (target !== path) linkedFrom.get(target).add(path);
  }

  if (/noindex/i.test(`${page.robots} ${response.headers.get("x-robots-tag") ?? ""}`)) report("error", path, "is in the sitemap but marked noindex");
  if (!page.canonical) report("error", path, "has no canonical link");
  else if (pathOf(page.canonical) !== path) report("error", path, `canonical points to ${readable(page.canonical)}`);
  else if (!local && new URL(page.canonical).origin !== base) report("error", path, `canonical is on another host: ${page.canonical}`);
  if (!page.title) report("error", path, "has no title");
  if (!page.description) report("error", path, "has no description");
  else if (TEMPLATE.test(page.description)) report("error", path, "description is generated boilerplate");
  else if (page.description.length < 50) report("warning", path, `description is only ${page.description.length} characters`);
  if (page.h1 !== 1) report("warning", path, `has ${page.h1} h1 headings`);
  if (!page.ogImage) report("error", path, "has no share image");
  else if (/\.svg(\?|$)/i.test(page.ogImage)) report("error", path, "share image is an SVG, which social sites do not show");
  if (page.ogUrl && pathOf(page.ogUrl) !== path) report("error", path, `is shared as ${readable(page.ogUrl)}`);
  if (page.badSchema) report("error", path, `${page.badSchema} structured data block(s) do not parse`);
  if (page.missingAlt) report("warning", path, `${page.missingAlt} image(s) have no alt attribute`);
});

for (const field of ["title", "description"]) {
  const seen = new Map();
  for (const page of pages) if (page[field]) seen.set(page[field], [...(seen.get(page[field]) ?? []), page.path]);
  for (const same of seen.values()) if (same.length > 1) report("warning", same.join(" + "), `share the same ${field}`);
}

const listed = new Set(paths);
for (const path of paths) if (path !== "/" && !linkedFrom.get(path)?.size) report("error", path, "has no internal links pointing to it");
// Archive filters are blocked in robots.txt and number in the thousands.
await each([...linkedFrom.keys()].filter((path) => !listed.has(path) && !path.startsWith("/archive?")), async (path) => {
  const source = [...linkedFrom.get(path)][0] ?? path;
  try {
    const { status } = await get(base + encodeURI(path));
    if (status >= 400) report("error", source, `links to ${path}, which returned ${status}`);
  } catch (error) { report("error", source, `links to ${path}, which failed: ${error.message}`); }
});

if (!local) {
  await each(OLD_HOSTS, async (url) => {
    try { if ((await get(url)).status === 200) report("error", url, "old copy of the site is still public; redirect or delete it"); } catch { /* gone, as wanted */ }
  });
}

const order = { error: 0, warning: 1 };
findings.sort((a, b) => order[a.level] - order[b.level] || a.page.localeCompare(b.page));
for (const { level, page, message } of findings) console.log(`${level.toUpperCase().padEnd(8)}${page}: ${message}`);
const errors = findings.filter(({ level }) => level === "error").length;
console.log(`\n${base}: ${pages.length} of ${paths.length} pages checked, ${errors} errors, ${findings.length - errors} warnings`);
if (jsonPath) writeFileSync(jsonPath, JSON.stringify({ base, checkedAt: new Date().toISOString(), findings, pages: pages.map(({ links, ...page }) => ({ ...page, linkCount: links.length })) }, null, 2));
process.exitCode = errors ? 1 : 0;
