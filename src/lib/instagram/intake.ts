import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const MAX_AGE_SECONDS = 600; // Refuse readings older than 10 minutes.
export const MAX_REPORT_BYTES = 2_000_000;
export const MAX_LIVE_BYTES = 256_000;

const nullableNum = z.number().finite().nullable();
const nullableInt = z.number().int().nullable();

const growthSchema = z
  .object({
    views: nullableNum,
    likes: nullableNum,
    comments: nullableNum,
    shares: nullableNum,
    saves: nullableNum,
    followers: nullableInt,
    growth: nullableNum,
    hours: z.number().finite(),
    like_rate: nullableNum.optional(),
    engagement_rate: nullableNum.optional(),
    like_to_audience: nullableNum.optional(),
  })
  .nullable();

const reelSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  published: z.number().finite(),
  duration: nullableNum,
  url: z.string(),
  views: nullableNum,
  likes: nullableNum,
  comments: nullableNum,
  shares: nullableNum,
  saves: nullableNum,
  reach: nullableNum,
  avg_seconds: nullableNum,
  skip_rate: nullableNum,
  gain24: nullableNum,
  trail: z.array(z.tuple([z.string(), z.number().finite()])),
  like_rate: nullableNum,
  engagement_rate: nullableNum,
  like_to_audience: nullableNum,
  cover: z.string().nullable().optional(),
});

export const reportPayloadSchema = z.object({
  kind: z.literal("instagram-report"),
  sent: z.number().int(),
  at: z.number().int(),
  from: z.number().int(),
  account: z.object({
    ok: z.boolean(),
    note: z.string(),
    read_at: nullableNum,
    videos: z.number().int().optional(),
    followers: nullableInt.optional(),
    totals: z
      .object({
        views: nullableNum,
        likes: nullableNum,
        comments: nullableNum,
        shares: nullableNum,
        saves: nullableNum,
        like_rate: nullableNum,
        engagement_rate: nullableNum,
        like_to_audience: nullableNum,
      })
      .optional(),
    typical: nullableNum.optional(),
    recent_typical: nullableNum.optional(),
    recent_n: z.number().int().optional(),
    earlier_typical: nullableNum.optional(),
    earlier_n: z.number().int().optional(),
    trend: nullableNum.optional(),
    uploads: z.array(z.unknown()).nullable().optional(),
    window: growthSchema.optional(),
    periods: z
      .object({
        half_day: growthSchema,
        day: growthSchema,
        week: growthSchema,
        month: growthSchema,
      })
      .optional(),
  }),
  audience_insights: z.unknown().nullable().optional(),
  timing: z.unknown(),
  weekdays: z.array(z.unknown()),
  recommendations: z.array(z.unknown()).max(5),
  reels: z.array(reelSchema),
  daily: z.array(z.tuple([z.string(), z.number().finite()])),
  totals: z.array(z.unknown()),
  weeks: z.array(z.unknown()),
  hours: z.array(z.unknown()),
  reports: z.array(z.unknown()),
});

export const livePayloadSchema = z.object({
  kind: z.literal("instagram-live"),
  sent: z.number().int(),
  at: z.number().int(),
  ok: z.boolean(),
  read_at: nullableInt,
  views: nullableNum,
  videos: nullableInt,
  five: nullableNum,
  hour: nullableNum,
  today: nullableNum,
  since: nullableInt,
  followers: nullableInt.optional(),
  followers_hour: nullableInt.optional(),
  followers_today: nullableInt.optional(),
  follow_rate: nullableNum.optional(),
  comments: nullableInt.optional(),
  comments_five: nullableInt.optional(),
  comments_hour: nullableInt.optional(),
  comments_today: nullableInt.optional(),
  comment_rate: nullableNum.optional(),
  likes: nullableInt.optional(),
  likes_hour: nullableInt.optional(),
  likes_today: nullableInt.optional(),
  buckets: z.array(z.tuple([z.number().int(), nullableNum])),
  rising: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      url: z.string(),
      views: nullableNum,
      hour: z.number().finite(),
    }),
  ),
});

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function verifyEd25519Signature(
  rawBody: Uint8Array,
  signatureB64: string | null,
  publicKeyB64: string | undefined,
): Promise<boolean> {
  if (!signatureB64 || !publicKeyB64) return false;
  try {
    const pubBytes = fromBase64(publicKeyB64);
    const sigBytes = fromBase64(signatureB64);
    if (pubBytes.byteLength !== 32 || sigBytes.byteLength !== 64) return false;
    const key = await crypto.subtle.importKey(
      "raw",
      pubBytes as BufferSource,
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify("Ed25519", key, sigBytes as BufferSource, rawBody as BufferSource);
  } catch {
    return false;
  }
}

export type IntakeResult =
  | { ok: true; kind: "report" | "live"; sentAt: number }
  | { ok: false; status: number; error: string };

type SnapshotStore = {
  findUnique: typeof prisma.instagramSnapshot.findUnique;
  upsert: typeof prisma.instagramSnapshot.upsert;
};

export async function processSignedSnapshot(params: {
  kind: "report" | "live";
  rawBody: Uint8Array;
  signature: string | null;
  publicKey?: string;
  maxBytes: number;
  nowSeconds?: number;
  store?: SnapshotStore;
}): Promise<IntakeResult> {
  const {
    kind,
    rawBody,
    signature,
    publicKey = process.env.INSTAGRAM_PUBLIC_KEY,
    maxBytes,
    nowSeconds = Math.floor(Date.now() / 1000),
    store = prisma.instagramSnapshot,
  } = params;

  if (!publicKey) {
    return { ok: false, status: 503, error: "Instagram intake key not configured" };
  }
  if (rawBody.byteLength === 0 || rawBody.byteLength > maxBytes) {
    return { ok: false, status: 413, error: "Payload size out of bounds" };
  }

  // Verify signature on the raw body BEFORE parsing JSON.
  const validSig = await verifyEd25519Signature(rawBody, signature, publicKey);
  if (!validSig) {
    return { ok: false, status: 401, error: "Invalid signature" };
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }

  const schema = kind === "report" ? reportPayloadSchema : livePayloadSchema;
  const parsed = schema.safeParse(jsonBody);
  if (!parsed.success) {
    return { ok: false, status: 400, error: "Invalid payload structure" };
  }

  const sentAt = parsed.data.sent;
  if (Math.abs(nowSeconds - sentAt) > MAX_AGE_SECONDS) {
    return { ok: false, status: 400, error: "Stale or future timestamp" };
  }

  const existing = await store.findUnique({ where: { kind }, select: { sentAt: true } });
  if (existing && sentAt <= existing.sentAt) {
    return { ok: false, status: 409, error: "Repeated or older reading" };
  }

  await store.upsert({
    where: { kind },
    create: { kind, sentAt, payload: parsed.data as Prisma.InputJsonValue },
    update: { sentAt, payload: parsed.data as Prisma.InputJsonValue },
  });

  return { ok: true, kind, sentAt };
}
