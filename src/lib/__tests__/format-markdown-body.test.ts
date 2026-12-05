import { formatMarkdownBody } from "@/lib/markdown";
describe("formatMarkdownBody", () => {
  it("splits prose lines into paragraphs", () => {
    expect(formatMarkdownBody("এক\nদুই")).toBe("এক\n\nদুই");
  });
  it("keeps verse fences intact", () => {
    const v = "আগে\n\n```verse\nলাইন এক\nলাইন দুই\n```\n\nপরে";
    expect(formatMarkdownBody(v)).toBe(v);
  });
  it("keeps lists and tables", () => {
    expect(formatMarkdownBody("1. a\n2. b")).toBe("1. a\n2. b");
    expect(formatMarkdownBody("| a | b |\n| - | - |")).toBe("| a | b |\n| - | - |");
  });
  it("is idempotent", () => {
    const once = formatMarkdownBody("“উক্তি”\nএক\nদুই\n\n```verse\nক\nখ\n```");
    expect(formatMarkdownBody(once)).toBe(once);
  });
  it("normalises CRLF", () => {
    expect(formatMarkdownBody("এক\r\nদুই")).toBe("এক\n\nদুই");
  });
});
