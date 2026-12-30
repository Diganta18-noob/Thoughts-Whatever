import { NextResponse } from "next/server";

const findMany = jest.fn();
const updateMany = jest.fn();
const snapshot = jest.fn();
const audit = jest.fn();
const revalidate = jest.fn();
let role = "EDITOR";

jest.mock("@/lib/prisma", () => ({
  prisma: { piece: { findMany: () => findMany(), updateMany: (args: unknown) => updateMany(args) } },
}));
jest.mock("@/lib/revisions", () => ({ createRevisionSnapshot: (...args: unknown[]) => snapshot(...args) }));
jest.mock("@/lib/audit", () => ({ auditPieceAction: async (...args: unknown[]) => audit(...args) }));
jest.mock("@/lib/auth", () => ({ requireAdmin: async () => (role ? { id: "a", email: "a@b.c", role } : null) }));
jest.mock("@/lib/admin-api", () => ({
  ...jest.requireActual("@/lib/admin-api"),
  revalidatePiece: (...args: unknown[]) => revalidate(...args),
}));

import { POST } from "../bulk/route";

const piece = (id: string, extra = {}) => ({
  id, slug: id, kind: "BLOG", titleBn: id, bodyBn: "text", status: "DRAFT", reviewStatus: "draft", publishedAt: null, ...extra,
});
const send = async (status: string, ids: string[]) => {
  const res = (await POST(
    new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ ids, status }) }),
  )) as NextResponse;
  return { code: res.status, body: await res.json() };
};

beforeEach(() => {
  jest.clearAllMocks();
  role = "EDITOR";
  updateMany.mockResolvedValue({ count: 1 });
});

test("an editor publishes several drafts, with history, audit and page refresh for each", async () => {
  findMany.mockResolvedValue([piece("a"), piece("b")]);
  expect((await send("PUBLISHED", ["a", "b", "a"])).body).toEqual({ ok: true, changed: ["a", "b"], scheduled: [], failed: [] });
  expect(updateMany.mock.calls[0][0].data).toMatchObject({
    status: "PUBLISHED", reviewStatus: "published", publishedAt: expect.any(Date), previewToken: null,
  });
  for (const mock of [updateMany, snapshot, audit, revalidate]) expect(mock).toHaveBeenCalledTimes(2);
  expect(snapshot.mock.invocationCallOrder[0]).toBeLessThan(updateMany.mock.invocationCallOrder[0]);
});

test("the first publish date is kept when a piece is published again", async () => {
  const publishedAt = new Date("2020-01-01");
  findMany.mockResolvedValue([piece("a", { status: "ARCHIVED", publishedAt })]);
  await send("PUBLISHED", ["a"]);
  expect(updateMany.mock.calls[0][0].data.publishedAt).toEqual(publishedAt);
});

test("a future date schedules instead of publishing early", async () => {
  findMany.mockResolvedValue([piece("a", { publishedAt: new Date(Date.now() + 1e8) })]);
  expect((await send("PUBLISHED", ["a"])).body).toMatchObject({ changed: [], scheduled: ["a"] });
  expect(updateMany.mock.calls[0][0].data).toMatchObject({ status: "DRAFT", reviewStatus: "scheduled" });
});

test("moving a scheduled piece to draft cancels the schedule", async () => {
  findMany.mockResolvedValue([piece("a", { reviewStatus: "scheduled", publishedAt: new Date(Date.now() + 1e8) })]);
  expect((await send("DRAFT", ["a"])).body.changed).toEqual(["a"]);
  expect(updateMany.mock.calls[0][0].data.reviewStatus).toBe("draft");
});

test("an author cannot publish, nor touch live or scheduled pieces, but can archive a draft", async () => {
  role = "AUTHOR";
  expect((await send("PUBLISHED", ["a"])).code).toBe(403);
  findMany.mockResolvedValue([
    piece("live", { status: "PUBLISHED", reviewStatus: "published" }), piece("soon", { reviewStatus: "scheduled" }), piece("own"),
  ]);
  const { body } = await send("ARCHIVED", ["live", "soon", "own"]);
  expect(body.changed).toEqual(["own"]);
  expect(body.failed.map((f: { id: string }) => f.id)).toEqual(["live", "soon"]);
});

test.each([["VIEWER", 403], ["", 401]])("role %p is refused", async (who, code) => {
  role = who;
  expect((await send("DRAFT", ["a"])).code).toBe(code);
  expect(updateMany).not.toHaveBeenCalled();
});

test("one failure does not stop the rest, and each is named", async () => {
  findMany.mockResolvedValue([piece("empty", { bodyBn: " " }), piece("raced"), piece("broken"), piece("good")]);
  updateMany.mockResolvedValueOnce({ count: 0 }).mockRejectedValueOnce(new Error("db"));
  jest.spyOn(console, "error").mockImplementation(() => {});
  const { body } = await send("PUBLISHED", ["missing", "empty", "raced", "broken", "good"]);
  expect(body.changed).toEqual(["good"]);
  expect(body.failed.map((f: { id: string }) => f.id)).toEqual(["missing", "empty", "raced", "broken"]);
  expect(revalidate).toHaveBeenCalledTimes(1);
});

test("a piece already in that state is left alone", async () => {
  findMany.mockResolvedValue([piece("a")]);
  expect((await send("DRAFT", ["a"])).body).toEqual({ ok: true, changed: [], scheduled: [], failed: [] });
  expect(updateMany).not.toHaveBeenCalled();
});

test("more than 50, none, or an unknown status is refused", async () => {
  expect((await send("DRAFT", Array.from({ length: 51 }, (_, i) => `${i}`))).code).toBe(400);
  expect((await send("DRAFT", [])).code).toBe(400);
  expect((await send("DELETED", ["a"])).code).toBe(400);
});
