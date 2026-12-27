import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLISHED } from "@/lib/pieces";
import { bengaliSearchKey } from "@/lib/bengali";

/**
 * The whole search index as one JSON payload.
 *
 * Search runs in the browser against this file rather than as a query per
 * keystroke. For a corpus in the hundreds that is faster, cheaper, and — the
 * real reason — it means the fuzzy Bengali matching can be as expensive as it
 * needs to be without a round trip.
 *
 * The consonant skeleton is computed here, not in the browser, so the client
 * does not fold the same few hundred strings on every page load.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  try {
    const pieces = await prisma.piece.findMany({
      where: PUBLISHED,
      select: {
        slug: true,
        kind: true,
        titleBn: true,
        titleEn: true,
        dekBn: true,
        excerptBn: true,
        readingMinutes: true,
        tags: { select: { labelBn: true } },
        authors: { select: { nameBn: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const docs = pieces.map((piece) => {
      const tagsText = piece.tags.map((t) => t.labelBn).join(" ");
      const authorsText = piece.authors.map((a) => a.nameBn).join(" ");

      return {
        slug: piece.slug,
        kind: piece.kind,
        titleBn: piece.titleBn,
        titleEn: piece.titleEn,
        excerptBn: piece.dekBn || piece.excerptBn || "",
        tagsText,
        authorsText,
        authors: piece.authors.map((a) => a.nameBn),
        readingMinutes: piece.readingMinutes,
        key: bengaliSearchKey(
          `${piece.titleBn} ${piece.titleEn ?? ""} ${authorsText} ${tagsText}`,
        ),
      };
    });

    return NextResponse.json(docs, {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=3600, stale-while-revalidate=86400",
        "CDN-Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    console.error("search-index generation failed:", err);
    return NextResponse.json([], {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
