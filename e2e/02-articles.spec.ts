import { test, expect, type Browser, type Page } from "@playwright/test";
import { STORAGE_STATE } from "../playwright.config";

/** The editor's fields have a visible label next to them but no `name`. */
function field(page: Page, label: string) {
  return page.locator(`span.label:text-is("${label}") + div`).locator("input, textarea");
}

function row(page: Page, slug: string) {
  return page.getByRole("listitem").filter({ hasText: `/${slug}` });
}

/** Opens a page as a new visitor: browsers may reuse their own copy of a public page. */
async function asVisitor(browser: Browser, path: string, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const page = await context.newPage();
    await page.goto(path);
    await check(page);
  } finally {
    await context.close();
  }
}

test.describe("Article Management & Publishing Lifecycle (CRUD)", () => {
  test.use({ storageState: STORAGE_STATE }); // Use saved logged-in session

  test("Happy path: Create, edit, and delete an article", async ({ page }) => {
    const slug = `e2e-test-article-${Date.now()}`;
    const title = "ইটুই টেস্ট নিবন্ধ";
    const editedTitle = `${title} সম্পাদিত`;
    const body = "এটি একটি প্লেরাইট ইটুই স্বয়ংক্রিয় পরীক্ষার লেখা।";
    const excerpt = "পরীক্ষার সারাংশ";

    await page.goto("/admin/pieces/new");
    await field(page, "Title (Bengali)").fill(title);
    await field(page, "Slug").fill(slug);
    await field(page, "Body (Markdown)").fill(body);

    // Empty optional panels start folded, and must still accept text once opened.
    const excerptPanel = page.getByRole("button", { name: "Excerpt & SEO" });
    await expect(excerptPanel).toHaveAttribute("aria-expanded", "false");
    await expect(field(page, "Excerpt")).toBeHidden();
    await excerptPanel.click();
    await field(page, "Excerpt").fill(excerpt);

    await page.getByRole("button", { name: "Save Draft" }).click();
    await page.waitForURL((url) => /^\/admin\/pieces\/(?!new$)[^/]+$/.test(url.pathname));

    // What the server stored, not what the form still remembers.
    await page.reload();
    await expect(field(page, "Title (Bengali)")).toHaveValue(title);
    await expect(field(page, "Slug")).toHaveValue(slug);
    await expect(field(page, "Body (Markdown)")).toHaveValue(body);
    await expect(excerptPanel).toHaveAttribute("aria-expanded", "true");
    await expect(field(page, "Excerpt")).toHaveValue(excerpt);

    await field(page, "Title (Bengali)").fill(editedTitle);
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("No unsaved changes")).toBeVisible();

    await page.goto(`/admin/pieces?q=${slug}`);
    await expect(row(page, slug)).toContainText(editedTitle);
    await expect(row(page, slug)).toContainText("DRAFT");

    await row(page, slug).getByRole("button", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete Piece" }).click();
    await expect(row(page, slug)).toHaveCount(0);
  });

  test("Failure state: Validation error on empty title", async ({ page }) => {
    await page.goto("/admin/pieces/new");

    await field(page, "Slug").fill(`empty-test-${Date.now()}`);
    // Leave title empty
    await field(page, "Body (Markdown)").fill("লেখা...");
    await page.getByRole("button", { name: "Save Draft" }).click();

    await expect(page.getByText("শিরোনাম দিতে হবে").first()).toBeVisible();
    await expect(page).toHaveURL("/admin/pieces/new");
  });

  test("Bulk actions: publish two pieces, then take them off the site", async ({ page, browser }) => {
    const stamp = `e2e-bulk-${Date.now()}`;
    const slugs = [`${stamp}-a`, `${stamp}-b`];
    const ids: string[] = [];

    async function bulk(action: "Publish" | "Move to draft") {
      await page.getByLabel("Select all shown").check();
      const actions = page.getByRole("group", { name: "Change several pieces" });
      await expect(actions).toContainText("2 pieces selected");
      await actions.getByRole("button", { name: action }).click();
      const confirm = page.getByRole("alertdialog");
      await expect(confirm).toContainText(`${action}: 2 pieces?`);
      await confirm.getByRole("button", { name: action }).click();
    }

    try {
      for (const slug of slugs) {
        const res = await page.request.post("/api/admin/pieces", {
          data: { kind: "RACHANA", status: "DRAFT", slug, titleBn: `লেখা ${slug}`, bodyBn: "পরীক্ষার লেখা।" },
        });
        expect(res.status(), await res.text()).toBe(200);
        ids.push((await res.json()).id);
      }

      await page.goto(`/admin/pieces?q=${stamp}`);
      await expect(page.getByText("DRAFT", { exact: true })).toHaveCount(3); // the filter and both rows
      await bulk("Publish");
      for (const slug of slugs) await expect(row(page, slug)).toContainText("PUBLISHED");
      for (const slug of slugs) {
        await asVisitor(browser, `/writing/${slug}`, (visitor) =>
          expect(visitor.getByRole("heading", { level: 1 })).toContainText(slug),
        );
      }

      await page.goto(`/admin/pieces?q=${stamp}`);
      await bulk("Move to draft");
      for (const slug of slugs) await expect(row(page, slug)).toContainText("DRAFT");
      for (const slug of slugs) {
        await asVisitor(browser, `/writing/${slug}`, async (visitor) => {
          await expect(visitor.getByRole("navigation", { name: "Recovery navigation" })).toBeVisible();
          await expect(visitor.getByRole("article")).toHaveCount(0);
        });
      }
    } finally {
      for (const id of ids) await page.request.delete(`/api/admin/pieces/${id}`);
    }
  });
});
