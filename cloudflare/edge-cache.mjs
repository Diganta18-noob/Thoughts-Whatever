/**
 * Routes Vercel's CDN used to cache from their s-maxage header. Cloudflare does
 * not cache Worker responses by itself, so each would otherwise hit the
 * database or the image optimizer on every request. All are public.
 */
const EDGE_CACHED = /^\/(_next\/image|api\/cover\/.+|api\/search-index|rss\.xml|sitemap\.xml)$/;

/** Read their filters from the address, so each full address is its own page. */
const FILTERED_PAGES = ["/archive", "/reference"];

/**
 * Public pages that look the same to everyone. Sending even a stored one through
 * OpenNext can exceed the free plan's 10 ms of CPU. Single references are left
 * out on purpose, so a rights change there is not held back by a copy.
 */
const PUBLIC_PAGES =
  /^\/(|about|contact|privacy|letter|resource\/[^/]+|(writing|blog|documentary|series|authors)(\/[^/]+)?)$/;

const isPage = (pathname) => FILTERED_PAGES.includes(pathname) || PUBLIC_PAGES.test(pathname);

/**
 * A page's address also answers with in-app navigation data and, for most,
 * markdown. The Cache API cannot tell those apart, so only web page requests
 * qualify.
 */
function isPageRequest(request, url) {
  const { headers } = request;
  return (
    isPage(url.pathname) &&
    !url.searchParams.has("_rsc") &&
    ![...headers.keys()].some((name) => name === "rsc" || name.startsWith("next-router-")) &&
    !(headers.get("accept") ?? "").toLowerCase().includes("text/markdown") &&
    !(headers.get("cookie") ?? "").includes("__prerender_bypass=")
  );
}

/** The key to cache this request under, or null when it must not be cached. */
export function edgeCacheKey(request, version) {
  const key = new URL(request.url);
  if (request.method !== "GET") return null;
  if (!EDGE_CACHED.test(key.pathname) && !isPageRequest(request, key)) return null;
  if (key.pathname === "/_next/image") {
    // The optimizer picks a format from Accept, which the Cache API ignores.
    const accept = request.headers.get("accept") ?? "";
    const format = ["avif", "webp"].find((type) => accept.includes(`image/${type}`)) ?? "original";
    key.searchParams.append("edge-format", format);
  }
  // The query changes nothing on these, and links shared on social media each carry their own.
  if (PUBLIC_PAGES.test(key.pathname)) key.search = "";
  // A deploy removes the script files that older copies of a page point to.
  if (version && isPage(key.pathname)) key.searchParams.append("edge-version", version);
  return new Request(key);
}

/** How long it is kept comes from the response's own s-maxage. */
export function isStorable(request, response) {
  if (response.status !== 200 || response.headers.has("set-cookie")) return false;
  return !isPage(new URL(request.url).pathname) || (response.headers.get("content-type") ?? "").startsWith("text/html");
}
