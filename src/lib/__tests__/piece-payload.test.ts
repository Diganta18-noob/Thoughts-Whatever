const update = jest.fn();
jest.mock("@/lib/prisma", () => ({ prisma: { piece: { update: (...args: unknown[]) => update(...args) } } }));

import { updatePiece } from "@/lib/admin-pieces";
import { buildPiecePayload } from "@/lib/piece-payload";
import { pieceInputSchema } from "@/lib/validation";

const form = {
  kind: "BLOG" as const, status: "DRAFT" as const, slug: " s ", titleBn: "ক", titleEn: "", subtitleBn: "", dekBn: "",
  bodyBn: "কথা", excerptBn: "", coverImage: "", coverImageWidth: null, coverImageHeight: null,
  thumbnailImage: "https://example.com/thumb.jpg", reelUrl: "", videoUrl: "", audioUrl: "", audioSec: "",
  featured: false, seoDescription: "", ogImage: "", publishedAt: "", seriesId: "", seriesOrder: "",
  authorIds: [], tagIds: [], sources: [], timeline: [],
};

beforeEach(() => update.mockReset().mockResolvedValue({ id: "p" }));

test("the editor sends every field the server accepts, so a save cannot blank one", () => {
  const payload = buildPiecePayload(form, "DRAFT");
  expect(Object.keys(payload).sort()).toEqual(Object.keys(pieceInputSchema.shape).sort());
});

test("saving keeps the card thumbnail", async () => {
  await updatePiece("p", pieceInputSchema.parse(buildPiecePayload(form, "DRAFT")), true);
  expect(update.mock.calls[0][0].data.thumbnailImage).toBe("https://example.com/thumb.jpg");
});

test("a request without a thumbnail leaves the stored one alone, and an emptied field removes it", async () => {
  const { thumbnailImage: _omitted, ...rest } = buildPiecePayload(form, "DRAFT");
  await updatePiece("p", pieceInputSchema.parse(rest), true);
  expect(update.mock.calls[0][0].data.thumbnailImage).toBeUndefined();
  await updatePiece("p", pieceInputSchema.parse({ ...rest, thumbnailImage: "" }), true);
  expect(update.mock.calls[1][0].data.thumbnailImage).toBeNull();
});
