import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const start = Date.now();
  try {
    // Public endpoint: content counts only — the number of admin accounts is not shared.
    const [pieceCount, documentaryCount, authorCount] = await Promise.all([
      prisma.piece.count(),
      prisma.piece.count({ where: { kind: "DOCUMENTARY", status: "PUBLISHED" } }),
      prisma.author.count(),
    ]);

    const latencyMs = Date.now() - start;

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        latencyMs,
        counts: {
          pieces: pieceCount,
          documentaries: documentaryCount,
          authors: authorCount,
        },
        isDatabaseEmpty: pieceCount === 0 && authorCount === 0,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        error: error?.message || "Database query failed",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  }
}
