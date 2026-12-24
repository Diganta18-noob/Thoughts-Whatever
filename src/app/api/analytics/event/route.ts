import { workersContext } from "@/lib/runtime";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { decodeGeoHeader, isAdminBrowser, isBotUserAgent } from "@/lib/analytics/visitor-filter";
import { sanitizeAttentionMetadata } from "@/lib/analytics/attention-payload";

const ALLOWED_EVENT_TYPES = new Set([
  "view",
  "scroll_25",
  "scroll_50",
  "scroll_75",
  "scroll_100",
  "instagram_click",
  "reel_click",
  "ping",
  "reference_catalogue",
  "reference_search",
  "reference_open",
  "reference_read",
  "reference_listen",
  "attention",
]);

const WORK_EVENTS = new Set(["reference_open", "reference_read", "reference_listen"]);

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limiter = rateLimit(`analytics:${ip}`, { windowMs: 60 * 1000, max: 60 });
  if (!limiter.success) {
    return NextResponse.json({ error: "Too many analytics events" }, { status: 429 });
  }

  const userAgentHeader = req.headers.get("user-agent");
  // Bots and the editor's own browser are acknowledged but not recorded.
  if (isBotUserAgent(userAgentHeader) || isAdminBrowser(req.headers.get("cookie"))) {
    return NextResponse.json({ ok: true, recorded: false });
  }

  try {
    const body = await req.json();
    const { pieceId, eventType, sessionId, referrer, metadata } = body;

    if (!eventType || !sessionId || !ALLOWED_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: "Invalid or missing required event fields" }, { status: 400 });
    }

    if (typeof sessionId !== "string" || sessionId.length > 100) {
      return NextResponse.json({ error: "Invalid sessionId format" }, { status: 400 });
    }
    const referenceWorkId = metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>).referenceWorkId
      : undefined;
    if (WORK_EVENTS.has(eventType) && (typeof referenceWorkId !== "string" || referenceWorkId.length > 100 || !referenceWorkId.trim())) {
      return NextResponse.json({ error: "Reference work id is required" }, { status: 400 });
    }

    const userAgent = userAgentHeader || undefined;

    // Capture edge geo data from Cloudflare / Vercel
    const cf = workersContext()?.cf;
    const country =
      cf?.country ||
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("cf-ipcountry") ||
      req.headers.get("x-country-code") ||
      null;

    const region =
      cf?.region ||
      decodeGeoHeader(req.headers.get("x-vercel-ip-country-region") || req.headers.get("x-region"));

    const city =
      cf?.city || decodeGeoHeader(req.headers.get("x-vercel-ip-city") || req.headers.get("x-city"));

    let safeMetadata: Record<string, unknown> =
      metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {};
    if (eventType === "attention") {
      const attention = sanitizeAttentionMetadata(metadata);
      if (!attention || typeof pieceId !== "string" || !pieceId) {
        return NextResponse.json({ error: "Invalid attention payload" }, { status: 400 });
      }
      safeMetadata = attention;
    } else if (JSON.stringify(safeMetadata).length > 4000) {
      return NextResponse.json({ error: "Metadata too large" }, { status: 413 });
    }

    const eventMetadata = {
      ...safeMetadata,
      ...(country ? { country } : {}),
      ...(region ? { region } : {}),
      ...(city ? { city } : {}),
    };

    await prisma.analyticsEvent.create({
      data: {
        pieceId: typeof pieceId === "string" && pieceId ? pieceId : null,
        eventType,
        sessionId,
        referrer: typeof referrer === "string" ? referrer.slice(0, 500) : null,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        metadata: Object.keys(eventMetadata).length > 0 ? eventMetadata : undefined,
      },
    });

    // Increment counters atomically without changing editorial last-modified dates.
    if (eventType === "view" && typeof pieceId === "string" && pieceId) {
      await prisma.$executeRaw`
        UPDATE "Piece"
        SET "viewCount" = "viewCount" + 1
        WHERE "id" = ${pieceId}
      `.catch(() => {});
    }
    if (eventType === "reference_open" && typeof referenceWorkId === "string") {
      await prisma.$executeRaw`
        UPDATE "ReferenceWork"
        SET "viewCount" = "viewCount" + 1
        WHERE "id" = ${referenceWorkId}
      `.catch(() => {});
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to store analytics event:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
