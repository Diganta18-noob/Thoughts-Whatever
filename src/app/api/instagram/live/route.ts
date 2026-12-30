import { NextResponse } from "next/server";
import { MAX_LIVE_BYTES, processSignedSnapshot } from "@/lib/instagram/intake";

export async function POST(request: Request) {
  const rawBuffer = await request.arrayBuffer();
  const result = await processSignedSnapshot({
    kind: "live",
    rawBody: new Uint8Array(rawBuffer),
    signature: request.headers.get("x-signature"),
    maxBytes: MAX_LIVE_BYTES,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, kind: result.kind, sentAt: result.sentAt });
}
