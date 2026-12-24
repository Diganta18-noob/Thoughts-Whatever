import { NextResponse } from "next/server";

const update = jest.fn();
const findUnique = jest.fn();
const findRevision = jest.fn();
const createRevision = jest.fn();
let role = "AUTHOR";

jest.mock("@/lib/prisma", () => {
  const prisma = {
    piece: {
      update: (...args: unknown[]) => update(...args),
      findUnique: (...args: unknown[]) => findUnique(...args),
    },
    articleRevision: {
      findUnique: (...args: unknown[]) => findRevision(...args),
      findFirst: async () => null,
      create: (...args: unknown[]) => createRevision(...args),
    },
    $transaction: (run: (tx: unknown) => unknown) => run(prisma),
  };
  return { prisma };
});
jest.mock("@/lib/audit", () => ({ logAuditEvent: jest.fn(), auditPieceAction: jest.fn() }));
jest.mock("@/lib/activity", () => ({ logActivity: jest.fn() }));
jest.mock("@/lib/runtime", () => ({ runAfterResponse: jest.fn() }));
jest.mock("@/lib/auth", () => ({
  requireAdmin: async () => ({ id: "a", email: "a@example.com", role }),
  requirePermission: async (resource: "content", action: "update" | "publish") =>
    jest.requireActual("@/lib/permissions").hasPermission(role, resource, action)
      ? { id: "a", email: "a@example.com", role }
      : null,
}));
jest.mock("@/lib/admin-api", () => ({
  guard: async () => ({ admin: { id: "a", role } }),
  readBody: async () => ({
    data: { status: "DRAFT", titleBn: "Changed", slug: "s", kind: "BLOG", bodyBn: "Changed", publishedAt: "2020-01-01T00:00:00Z" },
  }),
  fail: (message: string, code: number) => NextResponse.json({ error: message }, { status: code }),
  ok: (data: unknown) => NextResponse.json(data),
  revalidatePiece: jest.fn(),
}));

import { PUT } from "@/app/api/admin/pieces/[id]/route";
import { POST as restore } from "@/app/api/admin/pieces/[id]/revisions/route";

const props = { params: Promise.resolve({ id: "p" }) };
const saveEdit = () => PUT(new Request("http://localhost/api/admin/pieces/p", { method: "PUT" }), props);
const restoreVersion = () =>
  restore(
    new Request("http://localhost/api/admin/pieces/p/revisions", {
      method: "POST",
      body: JSON.stringify({ action: "restore", revisionId: "r" }),
    }) as never,
    props,
  );

function currentPiece(status: string, reviewStatus: string | null) {
  const piece = { id: "p", slug: "s", kind: "BLOG", titleBn: "t", status, reviewStatus };
  findUnique.mockResolvedValue(piece);
  findRevision.mockResolvedValue({ id: "r", pieceId: "p", version: 1, titleBn: "old", bodyBn: "old", metadata: {}, piece });
}

beforeEach(() => {
  role = "AUTHOR";
  update.mockReset().mockResolvedValue({ id: "p", slug: "s", kind: "BLOG" });
  createRevision.mockReset().mockResolvedValue({ id: "new" });
});

describe.each([
  ["saving an edit", saveEdit],
  ["restoring a version", restoreVersion],
])("%s", (_name, act) => {
  test.each([
    ["scheduled", "DRAFT", "scheduled"],
    ["published", "PUBLISHED", "published"],
  ])("is refused on a %s piece without publish rights", async (_label, status, reviewStatus) => {
    currentPiece(status, reviewStatus);
    expect((await act()).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
    expect(createRevision).not.toHaveBeenCalled();
  });

  test("is allowed on an ordinary draft, unless it gets scheduled or published meanwhile", async () => {
    currentPiece("DRAFT", null);
    expect((await act()).status).toBe(200);
    expect(update.mock.calls[0][0].where).toEqual({
      id: "p",
      status: { not: "PUBLISHED" },
      OR: [{ reviewStatus: null }, { reviewStatus: { not: "scheduled" } }],
    });
  });

  test("is refused if the piece is scheduled between the check and the write", async () => {
    currentPiece("DRAFT", null);
    update.mockRejectedValue(Object.assign(new Error("No record was found"), { code: "P2025" }));
    expect((await act()).status).toBe(403);
  });

  test("is allowed on a scheduled piece for an editor", async () => {
    role = "EDITOR";
    currentPiece("DRAFT", "scheduled");
    expect((await act()).status).toBe(200);
    expect(update.mock.calls[0][0].where).toEqual({ id: "p" });
  });
});
