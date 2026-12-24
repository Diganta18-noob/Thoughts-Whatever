import { updateReviewStatus } from "@/lib/staging";

const update = jest.fn();
jest.mock("@/lib/prisma", () => ({
  prisma: { piece: { update: (...args: unknown[]) => update(...args) } },
}));
jest.mock("@/lib/audit", () => ({ logAuditEvent: jest.fn() }));
jest.mock("@/lib/activity", () => ({ logActivity: jest.fn() }));

const admin = { id: "a", email: "a@example.com" };

beforeEach(() => {
  update.mockReset().mockResolvedValue({ id: "p", titleBn: "t", slug: "s", kind: "BLOG", reviewStatus: "draft" });
});

test("without publish rights, live and scheduled pieces are excluded but unreviewed drafts are not", async () => {
  await updateReviewStatus("p", "draft", admin, false);
  expect(update.mock.calls[0][0].where).toEqual({
    id: "p",
    status: { not: "PUBLISHED" },
    OR: [{ reviewStatus: null }, { reviewStatus: { not: "scheduled" } }],
  });
});

test("publishers can move any piece", async () => {
  await updateReviewStatus("p", "draft", admin, true);
  expect(update.mock.calls[0][0].where).toEqual({ id: "p" });
});
