/**
 * Routes Vercel's CDN used to cache from their s-maxage header. Cloudflare does
 * not cache Worker responses by itself, so each would otherwise hit the
 * database or the image optimizer on every request. All are public.
 */
const EDGE_CACHED = /^\/(_next\/image|api\/cover\/.+|api\/search-index|rss\.xml|sitemap\.xml)$/;

const ARCHIVE = "/archive";

/**
 * The archive reads its filters from the address, so Next.js builds it on every
 * visit. The same address also answers with markdown and with in-app navigation
 * data, and the Cache API cannot tell those apart, so only web page requests
 * qualify.
 */
function isArchivePage(request, url) {
  const { headers } = request;
  return (
    url.pathname === ARCHIVE &&
    !url.searchParams.has("_rsc") &&
    ![...headers.keys()].some((name) => name === "rsc" || name.startsWith("next-router-")) &&
    !(headers.get("accept") ?? "").toLowerCase().includes("text/markdown") &&
    !(headers.get("cookie") ?? "").includes("__prerender_bypass=")
  );
}

/** The key to cache this request under, or null when it must not be cached. */
export function edgeCacheKey(request) {
  const key = new URL(request.url);
  if (request.method !== "GET") return null;
  if (!EDGE_CACHED.test(key.pathname) && !isArchivePage(request, key)) return null;
  if (key.pathname === "/_next/image") {
    // The optimizer picks a format from Accept, which the Cache API ignores.
    const accept = request.headers.get("accept") ?? "";
    const format = ["avif", "webp"].find((type) => accept.includes(`image/${type}`)) ?? "original";
    key.searchParams.append("edge-format", format);
  }
  return new Request(key);
}

/** How long it is kept comes from the response's own s-maxage. */
export function isStorable(request, response) {
  if (response.status !== 200 || response.headers.has("set-cookie")) return false;
  const isPage = new URL(request.url).pathname === ARCHIVE;
  return !isPage || (response.headers.get("content-type") ?? "").startsWith("text/html");
}
