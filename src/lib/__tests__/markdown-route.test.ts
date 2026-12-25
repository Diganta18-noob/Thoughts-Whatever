/** @jest-environment node */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";

const renderPageMarkdown = jest.fn(async (path: string) => `# ${path}`);
jest.mock("@/lib/markdown-renderer", () => ({
  renderPageMarkdown: (path: string) => renderPageMarkdown(path),
  render404Markdown: () => "# 404",
}));

import { GET } from "@/app/api/markdown-negotiate/[[...path]]/route";

const get = async (address: string, path?: string[]) =>
  (await GET(new NextRequest(`https://example.com${address}`), { params: Promise.resolve({ path }) })).text();

describe("markdown for a page", () => {
  it("reads the page from the address, so a lost query cannot turn it into the homepage", async () => {
    // The request keeps the reader's address, as it does behind a rewrite.
    expect(await get("/documentary/নীলদর্পণ-1", ["documentary", "নীলদর্পণ-1"])).toBe("# /documentary/নীলদর্পণ-1");
    expect(await get("/about", ["about"])).toBe("# /about");
    expect(await get("/")).toBe("# /");
  });

  it("still answers direct calls that use ?path=", async () => {
    expect(await get("/api/markdown-negotiate?path=/about")).toBe("# /about");
  });

  it("has no rewrite that passes the page in a query", async () => {
    const { rewrites } = require("../../../next.config.js");
    const { beforeFiles } = await rewrites();
    const markdown = beforeFiles.filter((r: { destination: string }) => r.destination.includes("markdown-negotiate"));
    expect(markdown).toHaveLength(3);
    for (const rule of markdown) expect(rule.destination).not.toContain("?");
  });
});

describe("page HTML", () => {
  it("has no loading.tsx on public routes, which would leave <main> empty until scripts run", () => {
    const app = join(process.cwd(), "src/app");
    const folders = readdirSync(app, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.name === "loading.tsx")
      .map((entry) => entry.parentPath.slice(app.length + 1));
    expect(existsSync(join(app, "loading.tsx"))).toBe(false);
    expect(folders.filter((folder) => !folder.startsWith("admin"))).toEqual([]);
  });
});
