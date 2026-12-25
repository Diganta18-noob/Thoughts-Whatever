/** Reference pages are stored, so a rights change has to clear them or a withdrawn work stays visible. */
const revalidatePath = jest.fn();
jest.mock("next/cache", () => ({ revalidatePath, revalidateTag: jest.fn(), unstable_cache: (fn: unknown) => fn }));

const edition = { id: "e1", hostingMode: "EXTERNAL", rights: { status: "PUBLIC_DOMAIN" } };
const mockPrisma = {
  $transaction: jest.fn(async (steps: unknown[]) => Promise.all(steps)),
  referenceWork: {
    findUnique: jest.fn(),
    create: jest.fn(async () => ({ id: "w1" })),
    update: jest.fn(async () => ({ id: "w1" })),
    delete: jest.fn(async () => ({ id: "w1" })),
  },
  referenceEdition: { update: jest.fn(async () => edition) },
  referenceRights: { upsert: jest.fn(async () => ({})) },
  referenceRightsLog: { create: jest.fn(async () => ({})) },
  referenceAsset: { create: jest.fn(async () => ({ id: "a1", sizeBytes: null })) },
};
jest.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

let body: Record<string, unknown> = {};
jest.mock("@/lib/admin-api", () => ({
  ...jest.requireActual("@/lib/admin-api"),
  guard: jest.fn(async () => ({ admin: { email: "a@example.com" } })),
  readBody: jest.fn(async () => ({ data: body })),
}));

const props = { params: Promise.resolve({ id: "w1" }) };
const request = () => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const work = { id: "w1", slug: "w", editions: [edition] };

const cases: [string, Record<string, unknown>, unknown, () => Promise<Response>][] = [
  ["adding a work", { slug: "w", tags: [] }, null, async () => (await import("../reference/route")).POST(request())],
  ["editing a work", { titleBn: "x" }, work, async () => (await import("../reference/[id]/route")).PATCH(request(), props)],
  ["deleting a work", {}, work, async () => (await import("../reference/[id]/route")).DELETE(request(), props)],
  ["adding a file", { kind: "PDF" }, work, async () => (await import("../reference/[id]/assets/route")).POST(request(), props)],
  [
    "a rights review",
    { newStatus: "RESTRICTED", reason: "claim" },
    work,
    async () => (await import("../reference/[id]/rights-review/route")).POST(request(), props),
  ],
];

describe("stored reference pages", () => {
  beforeEach(() => revalidatePath.mockClear());

  it.each(cases)("are cleared after %s", async (_name, data, existing, call) => {
    body = data;
    mockPrisma.referenceWork.findUnique.mockResolvedValue(existing);
    const response = await call();
    expect(response.status).toBeLessThan(300);
    expect(revalidatePath).toHaveBeenCalledWith("/reference/[slug]", "page");
  });

  it("are left alone when the change fails", async () => {
    mockPrisma.referenceWork.delete.mockRejectedValueOnce(new Error("no"));
    const { DELETE } = await import("../reference/[id]/route");
    expect((await DELETE(request(), props)).status).toBe(500);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
export {};
