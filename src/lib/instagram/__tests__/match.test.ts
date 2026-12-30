import { extractReelCode, matchReelsToPieces } from "@/lib/instagram/match";
import { formatIN, formatIST, median } from "@/lib/instagram/format";
import type { InstagramReel, MatchedPiece } from "@/lib/instagram/types";

describe("Instagram reel matching & formatting", () => {
  it("extracts shortcodes from both /reel/ and /reels/ URLs", () => {
    expect(extractReelCode("https://www.instagram.com/reel/CxY123_abc/")).toBe("CxY123_abc");
    expect(extractReelCode("https://instagram.com/reels/Dz987-xyz/?igsh=abc")).toBe("Dz987-xyz");
    expect(extractReelCode("https://www.instagram.com/thoughts.whatever/reel/AbC123/")).toBe("AbC123");
    expect(extractReelCode("https://thoughtswhatever.in/documentary/test")).toBeNull();
    expect(extractReelCode(null)).toBeNull();
  });

  it("matches reels to pieces by shortcode and lists unmatched reels", () => {
    const reels: InstagramReel[] = [
      {
        id: "1",
        title: "Reel 1",
        published: 1_700_000_000,
        duration: null,
        url: "https://www.instagram.com/reel/CODE_A/",
        views: 1000,
        likes: 50,
        comments: 5,
        shares: 3,
        saves: 10,
        reach: 900,
        avg_seconds: 12.5,
        skip_rate: 25,
        gain24: 40,
        trail: [],
        like_rate: 0.05,
        engagement_rate: 0.068,
        like_to_audience: 0.01,
      },
      {
        id: "2",
        title: "Reel 2",
        published: 1_700_000_100,
        duration: null,
        url: "https://www.instagram.com/reels/CODE_B/",
        views: 500,
        likes: null,
        comments: null,
        shares: null,
        saves: null,
        reach: null,
        avg_seconds: null,
        skip_rate: null,
        gain24: null,
        trail: [],
        like_rate: null,
        engagement_rate: null,
        like_to_audience: null,
      },
    ];

    const pieces: MatchedPiece[] = [
      {
        id: "p1",
        slug: "test-piece",
        titleBn: "পরীক্ষা",
        kind: "DOCUMENTARY",
        reelUrl: "https://instagram.com/reels/CODE_A?utm_source=ig",
        series: null,
      },
    ];

    const result = matchReelsToPieces(reels, pieces);
    expect(result.matchedCount).toBe(1);
    expect(result.enriched[0].piece?.id).toBe("p1");
    expect(result.unmatched).toHaveLength(1);
    expect(result.unmatched[0].id).toBe("2");
  });

  it("formats numbers in Indian grouping and returns dash for missing values", () => {
    expect(formatIN(638879)).toBe("6,38,879");
    expect(formatIN(null)).toBe("—");
    expect(formatIN(undefined)).toBe("—");
    expect(formatIST(null)).toBe("—");
    expect(median([100, 200, 10000])).toBe(200);
    expect(median([])).toBeNull();
  });
});
