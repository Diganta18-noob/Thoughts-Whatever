import { NextRequest, NextResponse } from "next/server";
import { renderPageMarkdown, render404Markdown } from "@/lib/markdown-renderer";

export const dynamic = "force-dynamic";

const markdownHeaders = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Cache-Control": "private, no-store",
  "CDN-Cache-Control": "private, no-store",
  "Vercel-CDN-Cache-Control": "private, no-store",
  "Vary": "Accept",
};

/**
 * The page is named in the address, not in a query: on Cloudflare a query added
 * by a rewrite does not reach the route, so every page came back as the homepage.
 * `?path=` still works for direct calls.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ path?: string[] }> }) {
  const { path: segments } = await props.params;
  const path = segments?.length
    ? `/${segments.join("/")}`
    : request.nextUrl.searchParams.get("path") || "/";

  try {
    const markdown = await renderPageMarkdown(path);

    if (!markdown) {
      // Nonexistent content -> return 404 with markdown recovery content
      const notFoundBody = render404Markdown(path);
      return new NextResponse(notFoundBody, {
        status: 404,
        headers: markdownHeaders,
      });
    }

    return new NextResponse(markdown, {
      status: 200,
      headers: markdownHeaders,
    });
  } catch (error) {
    console.error("[markdown-negotiate] Error rendering markdown for", path, error);
    const fallback404 = render404Markdown(path);
    return new NextResponse(fallback404, {
      status: 404,
      headers: markdownHeaders,
    });
  }
}
