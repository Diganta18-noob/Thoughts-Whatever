import { edgeCacheKey, isStorable } from "../../../cloudflare/edge-cache.mjs";

const SITE = "https://www.thoughtswhatever.in";

function key(path: string, headers: Record<string, string> = {}, method = "GET") {
  return edgeCacheKey(new Request(SITE + path, { method, headers }))?.url ?? null;
}

function response(headers: Record<string, string>, status = 200) {
  return new Response("body", { status, headers });
}

describe("edgeCacheKey", () => {
  it("caches the archive as a web page, one entry per filter", () => {
    expect(key("/archive", { accept: "text/html" })).toBe(`${SITE}/archive`);
    expect(key("/archive", { accept: "*/*" })).toBe(`${SITE}/archive`);
    expect(key("/archive?tag=novel")).toBe(`${SITE}/archive?tag=novel`);
  });

  it("never caches the archive's markdown version", () => {
    expect(key("/archive", { accept: "text/markdown" })).toBeNull();
    expect(key("/archive", { accept: "text/html, Text/Markdown;q=0.9" })).toBeNull();
  });

  it.each(["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch"])(
    "never caches the archive's in-app navigation data (%s)",
    (name) => expect(key("/archive", { [name]: "1" })).toBeNull(),
  );

  it("never caches in-app navigation data marked only in the address", () => {
    expect(key("/archive?_rsc=abc")).toBeNull();
  });

  it("skips the archive for an editor in preview mode", () => {
    expect(key("/archive", { cookie: "a=1; __prerender_bypass=x" })).toBeNull();
    expect(key("/archive", { cookie: "theme=dark" })).toBe(`${SITE}/archive`);
  });

  it("leaves other pages, admin and non-GET requests alone", () => {
    for (const path of ["/archive/x", "/admin", "/api/admin/pieces", "/bookmarks"]) {
      expect(key(path)).toBeNull();
    }
    expect(key("/archive", {}, "POST")).toBeNull();
  });

  it("caches the reference list by the same rules, but not the pages under it", () => {
    expect(key("/reference", { accept: "text/html" })).toBe(`${SITE}/reference`);
    expect(key("/reference?type=BOOK")).toBe(`${SITE}/reference?type=BOOK`);
    expect(key("/reference", { rsc: "1" })).toBeNull();
    expect(key("/reference?_rsc=abc")).toBeNull();
    expect(key("/reference/some-work")).toBeNull();
    expect(key("/reference/some-work/read")).toBeNull();
    const list = new Request(`${SITE}/reference`);
    expect(isStorable(list, response({ "content-type": "text/html" }))).toBe(true);
    expect(isStorable(list, response({ "content-type": "text/x-component" }))).toBe(false);
  });

  const PUBLIC_PAGES = [
    "/", "/about", "/contact", "/privacy", "/letter", "/writing", "/blog", "/documentary",
    "/series", "/authors", "/resource/bangla-sahityer-timeline",
    ...["writing", "blog", "documentary", "series", "authors"].map((s) => `/${s}/${encodeURIComponent("নীলদর্পণ-১")}`),
  ];

  it.each(PUBLIC_PAGES)("caches the public page %s, only as a web page", (path) => {
    expect(key(path, { accept: "text/html" })).toBe(SITE + path);
    expect(key(path, { rsc: "1" })).toBeNull();
    expect(key(`${path}?_rsc=abc`)).toBeNull();
    expect(key(path, { accept: "text/markdown" })).toBeNull();
    expect(key(path, { cookie: "__prerender_bypass=x" })).toBeNull();
    expect(key(path, {}, "POST")).toBeNull();
    const page = new Request(SITE + path);
    expect(isStorable(page, response({ "content-type": "text/html" }))).toBe(true);
    expect(isStorable(page, response({ "content-type": "text/x-component" }))).toBe(false);
    expect(isStorable(page, response({ "content-type": "text/html" }, 404))).toBe(false);
  });

  it("keeps page copies apart between deploys, whose script files differ", () => {
    const at = (path: string, version?: string) => edgeCacheKey(new Request(SITE + path), version)?.url;
    for (const path of ["/", "/archive?tag=a"]) {
      expect(at(path, "v1")).not.toBe(at(path, "v2"));
      expect(at(path, "v1")).toBe(at(path, "v1"));
    }
    expect(at("/archive?tag=a", "v1")).not.toBe(at("/archive?tag=b", "v1"));
    expect(at("/api/cover/a", "v1")).toBe(at("/api/cover/a", "v2"));
  });

  it("shares one copy between links that differ only in tracking tags", () => {
    expect(key("/writing/a?igsh=1&utm_source=ig")).toBe(`${SITE}/writing/a`);
  });

  it.each([
    "/admin", "/admin/login", "/api/admin/pieces", "/preview/token", "/login", "/reset-password", "/search",
    "/letter/confirm?token=t", "/letter/unsubscribe?token=t", "/reference/a", "/reference/a/listen", "/writing/a/b",
  ])("never caches %s", (path) => {
    expect(key(path)).toBeNull();
  });

  it("still caches the public files, with one image entry per format", () => {
    for (const path of ["/sitemap.xml", "/rss.xml", "/api/search-index", "/api/cover/a"]) {
      expect(key(path)).toBe(SITE + path);
    }
    expect(key("/_next/image?url=a", { accept: "image/avif,image/webp" })).toContain("edge-format=avif");
    expect(key("/_next/image?url=a", { accept: "image/webp" })).toContain("edge-format=webp");
    expect(key("/_next/image?url=a")).toContain("edge-format=original");
  });
});

describe("isStorable", () => {
  const page = new Request(`${SITE}/archive`);

  it("stores a good archive page only when it is HTML", () => {
    expect(isStorable(page, response({ "content-type": "text/html; charset=utf-8" }))).toBe(true);
    expect(isStorable(page, response({ "content-type": "text/x-component" }))).toBe(false);
    expect(isStorable(page, response({ "content-type": "text/markdown" }))).toBe(false);
  });

  it("never stores errors or responses that set a cookie", () => {
    expect(isStorable(page, response({ "content-type": "text/html" }, 503))).toBe(false);
    expect(isStorable(page, response({ "content-type": "text/html", "set-cookie": "a=1" }))).toBe(false);
  });

  it("stores the public files whatever their type", () => {
    expect(isStorable(new Request(`${SITE}/rss.xml`), response({ "content-type": "application/xml" }))).toBe(true);
  });
});
