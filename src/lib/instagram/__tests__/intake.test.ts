import crypto from "node:crypto";
import { MAX_LIVE_BYTES, processSignedSnapshot } from "@/lib/instagram/intake";

function makeKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const pubRaw = publicKey.export({ type: "spki", format: "der" }).subarray(-32);
  return {
    publicB64: pubRaw.toString("base64"),
    sign: (bytes: Uint8Array) => crypto.sign(null, bytes, privateKey).toString("base64"),
  };
}

function liveSample(sent: number) {
  return {
    kind: "instagram-live",
    sent,
    at: sent,
    ok: true,
    read_at: sent,
    views: 50000,
    videos: 125,
    five: 12,
    hour: 95,
    today: 420,
    since: sent - 3600,
    buckets: [[sent - 300, 12]],
    rising: [{ id: "1", title: "Test Reel", url: "https://instagram.com/reel/abc/", views: 1000, hour: 15 }],
  };
}

function makeMemoryStore(initialSentAt?: number) {
  let saved = initialSentAt !== undefined ? { kind: "live", sentAt: initialSentAt, payload: {} } : null;
  return {
    findUnique: async () => (saved ? { sentAt: saved.sentAt } : null),
    upsert: async ({ create }: { create: { kind: string; sentAt: number; payload: unknown } }) => {
      saved = { kind: create.kind, sentAt: create.sentAt, payload: create.payload as object };
      return { ...saved, updatedAt: new Date() };
    },
  };
}

describe("Instagram signed intake", () => {
  const now = 1_798_650_000;

  it("accepts a valid Ed25519-signed reading", async () => {
    const keys = makeKeypair();
    const raw = new TextEncoder().encode(JSON.stringify(liveSample(now)));
    const store = makeMemoryStore();
    const res = await processSignedSnapshot({
      kind: "live",
      rawBody: raw,
      signature: keys.sign(raw),
      publicKey: keys.publicB64,
      maxBytes: MAX_LIVE_BYTES,
      nowSeconds: now,
      store: store as never,
    });
    expect(res).toEqual({ ok: true, kind: "live", sentAt: now });
  });

  it("refuses unsigned or tampered payloads", async () => {
    const keys = makeKeypair();
    const raw = new TextEncoder().encode(JSON.stringify(liveSample(now)));
    const sig = keys.sign(raw);
    const tampered = new TextEncoder().encode(JSON.stringify({ ...liveSample(now), views: 999999 }));
    const store = makeMemoryStore();

    const unsigned = await processSignedSnapshot({
      kind: "live",
      rawBody: raw,
      signature: null,
      publicKey: keys.publicB64,
      maxBytes: MAX_LIVE_BYTES,
      nowSeconds: now,
      store: store as never,
    });
    expect(unsigned).toEqual({ ok: false, status: 401, error: "Invalid signature" });

    const badSig = await processSignedSnapshot({
      kind: "live",
      rawBody: tampered,
      signature: sig,
      publicKey: keys.publicB64,
      maxBytes: MAX_LIVE_BYTES,
      nowSeconds: now,
      store: store as never,
    });
    expect(badSig).toEqual({ ok: false, status: 401, error: "Invalid signature" });
  });

  it("refuses stale and repeated readings", async () => {
    const keys = makeKeypair();
    const staleRaw = new TextEncoder().encode(JSON.stringify(liveSample(now - 900)));
    const stale = await processSignedSnapshot({
      kind: "live",
      rawBody: staleRaw,
      signature: keys.sign(staleRaw),
      publicKey: keys.publicB64,
      maxBytes: MAX_LIVE_BYTES,
      nowSeconds: now,
      store: makeMemoryStore() as never,
    });
    expect(stale).toEqual({ ok: false, status: 400, error: "Stale or future timestamp" });

    const repeatRaw = new TextEncoder().encode(JSON.stringify(liveSample(now)));
    const repeat = await processSignedSnapshot({
      kind: "live",
      rawBody: repeatRaw,
      signature: keys.sign(repeatRaw),
      publicKey: keys.publicB64,
      maxBytes: MAX_LIVE_BYTES,
      nowSeconds: now,
      store: makeMemoryStore(now) as never,
    });
    expect(repeat).toEqual({ ok: false, status: 409, error: "Repeated or older reading" });
  });
});
