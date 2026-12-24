/** @jest-environment node */
jest.mock("@/lib/prisma", () => ({ prisma: {} }));
jest.mock("@/lib/audit", () => ({ logAuditEvent: jest.fn() }));
jest.mock("@/lib/activity", () => ({ logActivity: jest.fn() }));
import { scorePiece } from "@/lib/seo-scanner";

const words = (n: number) => Array.from({ length: n }, () => "শব্দ").join(" ");

describe("scorePiece", () => {
  it("marks a 160-word piece as critical thin content", () => {
    const r = scorePiece({ titleBn: "কমলাকান্তের দপ্তর", bodyBn: words(160), coverImage: "x.jpg", seoDescription: "x".repeat(120) });
    expect(r.issues.find((i) => i.type === "thin_content")?.severity).toBe("critical");
    expect(r.score).toBeLessThan(70);
  });
  it("flags the template description", () => {
    const r = scorePiece({ titleBn: "ক খ", bodyBn: words(900), coverImage: "x", seoDescription: "ক — Thoughts Whatever-এ পড়ুন সম্পূর্ণ পাঠ ও বিশ্লেষণ।" });
    expect(r.issues.some((i) => i.message.includes("generic template"))).toBe(true);
  });
  it("gives a long, complete piece a high score", () => {
    const r = scorePiece({ titleBn: "নীলদর্পণ", bodyBn: `## ভূমিকা\n\n${words(1300)}`, coverImage: "x", seoDescription: "দীনবন্ধু মিত্রের নীলদর্পণ: নীলকরদের অত্যাচার, কৃষক বিদ্রোহ আর একটা নাটক কীভাবে ইতিহাস বদলাল।" });
    expect(r.issues).toHaveLength(0);
    expect(r.score).toBe(100);
  });
  it("reports duplicate titles", () => {
    const r = scorePiece({ titleBn: "কপালকুণ্ডলা", bodyBn: words(900), coverImage: "x", seoDescription: "y".repeat(100) }, "কপালকুণ্ডলা");
    expect(r.issues.some((i) => i.type === "duplicate_title")).toBe(true);
  });
});
