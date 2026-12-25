/** @jest-environment node */
jest.mock("@/lib/prisma", () => ({
  prisma: {
    analyticsEvent: { create: jest.fn().mockResolvedValue({ id: "event-1" }) },
    $executeRaw: jest.fn().mockResolvedValue(1),
  },
}));
jest.mock("@/lib/rate-limit", () => ({
  getClientIp: () => "127.0.0.1",
  rateLimit: () => ({ success: true }),
}));

import { prisma } from "@/lib/prisma";
import { POST } from "../route";

const create = prisma.analyticsEvent.create as jest.Mock;
const request = (eventType: string, metadata?: unknown) => new Request("http://localhost/api/analytics/event", {
  method: "POST",
  headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36" },
  body: JSON.stringify({ eventType, sessionId: "session-1", metadata }),
});

beforeEach(() => jest.clearAllMocks());

it("records a reference work open with its work id", async () => {
  const response = await POST(request("reference_open", { referenceWorkId: "work-1" }));
  expect(response.status).toBe(200);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ eventType: "reference_open", metadata: expect.objectContaining({ referenceWorkId: "work-1" }) }),
  }));
  expect(prisma.$executeRaw).toHaveBeenCalledWith(
    expect.arrayContaining([expect.stringContaining('UPDATE "ReferenceWork"')]),
    "work-1",
  );
});

it("rejects reference work activity without a work id", async () => {
  const response = await POST(request("reference_read"));
  expect(response.status).toBe(400);
  expect(create).not.toHaveBeenCalled();
});

it("ignores bots without recording anything", async () => {
  const response = await POST(new Request("http://localhost/api/analytics/event", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Googlebot/2.1" },
    body: JSON.stringify({ eventType: "view", sessionId: "s", pieceId: "p" }),
  }));
  expect(response.status).toBe(200);
  expect(create).not.toHaveBeenCalled();
});

it("ignores the editor's own browser", async () => {
  const response = await POST(new Request("http://localhost/api/analytics/event", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 Chrome/131", cookie: "tw_refresh=abc" },
    body: JSON.stringify({ eventType: "view", sessionId: "s", pieceId: "p" }),
  }));
  expect(response.status).toBe(200);
  expect(create).not.toHaveBeenCalled();
});

it("stores a sanitised attention beacon", async () => {
  const response = await POST(new Request("http://localhost/api/analytics/event", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 Chrome/131" },
    body: JSON.stringify({ eventType: "attention", sessionId: "s", pieceId: "p", metadata: { activeMs: 5000, depth: 30, total: 4, seq: 1, blocks: { "0": 2000, "bad": 1 } } }),
  }));
  expect(response.status).toBe(200);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ eventType: "attention", metadata: expect.objectContaining({ blocks: { "0": 2000 }, activeMs: 5000 }) }),
  }));
});

it("rejects attention beacons without a piece", async () => {
  const response = await POST(new Request("http://localhost/api/analytics/event", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 Chrome/131" },
    body: JSON.stringify({ eventType: "attention", sessionId: "s", metadata: { activeMs: 1, depth: 1, total: 1, blocks: {} } }),
  }));
  expect(response.status).toBe(400);
});
