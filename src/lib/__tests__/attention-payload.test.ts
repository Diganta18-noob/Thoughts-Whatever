import { sanitizeAttentionMetadata } from "@/lib/analytics/attention-payload";
import { decodeGeoHeader, isAdminBrowser, isBotUserAgent } from "@/lib/analytics/visitor-filter";

describe("sanitizeAttentionMetadata", () => {
  it("accepts a normal beacon", () => {
    expect(sanitizeAttentionMetadata({ activeMs: 12000, depth: 40, total: 20, seq: 1, blocks: { "0": 3000, "1": 9000 } }))
      .toEqual({ activeMs: 12000, depth: 40, total: 20, seq: 1, blocks: { "0": 3000, "1": 9000 } });
  });
  it("drops bad block keys and clamps values", () => {
    const out = sanitizeAttentionMetadata({ activeMs: 99999999, depth: 140, total: 5, blocks: { "x": 1, "-1": 5, "2": 700000 } })!;
    expect(out.activeMs).toBe(600000);
    expect(out.depth).toBe(100);
    expect(out.blocks).toEqual({ "2": 600000 });
  });
  it("rejects non-objects", () => {
    expect(sanitizeAttentionMetadata(null)).toBeNull();
    expect(sanitizeAttentionMetadata([1])).toBeNull();
    expect(sanitizeAttentionMetadata({ depth: 1 })).toBeNull();
  });
  it("trims layout snippets", () => {
    const out = sanitizeAttentionMetadata({ activeMs: 1, depth: 1, total: 1, blocks: {}, layout: ["  এক   দুই  ", 5] })!;
    expect(out.layout).toEqual(["এক দুই", ""]);
  });
  it("shortens the snippets of very long pieces so one beacon stays small", () => {
    const out = sanitizeAttentionMetadata({ activeMs: 1, depth: 1, total: 400, blocks: {}, layout: Array(400).fill("ক".repeat(500)) })!;
    expect(out.layout).toHaveLength(400);
    expect(out.layout!.join("").length).toBeLessThanOrEqual(12_000);
  });
});

describe("visitor filter", () => {
  it("flags bots and empty agents", () => {
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 HeadlessChrome/120")).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 Instagram 300.0")).toBe(false);
  });
  it("detects the editor's browser", () => {
    expect(isAdminBrowser("tw_theme=cream; tw_refresh=abc")).toBe(true);
    expect(isAdminBrowser("tw_theme=cream")).toBe(false);
  });
  it("decodes geo headers", () => {
    expect(decodeGeoHeader("Fort%20Worth")).toBe("Fort Worth");
    expect(decodeGeoHeader("%E0%A6")).toBe("%E0%A6");
    expect(decodeGeoHeader(null)).toBeNull();
  });
});
