import { test, expect } from "@playwright/test";
import { startMailSink } from "./mail-sink";

test.describe("Newsletter Subscription & Unsubscribe Lifecycle", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  let mail: Awaited<ReturnType<typeof startMailSink>>;
  test.beforeAll(async () => {
    mail = await startMailSink();
  });
  test.afterAll(() => mail?.stop());

  test("Happy path: Subscribe with valid email", async ({ page }) => {
    await page.goto("/letter");

    // The footer has the same form, so look only at the page's own.
    const form = page.getByRole("main");
    const testEmail = `reader_${Date.now()}@example.com`;
    await form.getByTestId("subscribe-email-input").fill(testEmail);
    await form.getByTestId("subscribe-submit").click();

    await expect(form.getByTestId("subscribe-success-msg")).toBeVisible();
    const sent = mail.messages.filter((message) => message.includes(`To: ${testEmail}`));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("/letter/confirm");
  });

  test("Failure state: Rate limiting trigger after multiple rapid signups", async ({ page }) => {
    await page.goto("/letter");

    // The limit is 8 a minute and counts empty requests too, so nothing is stored.
    await page.evaluate(async () => {
      for (let i = 0; i < 8; i++) await fetch("/api/subscribe", { method: "POST", body: "{}" });
    });

    const form = page.getByRole("main");
    await form.getByTestId("subscribe-email-input").fill(`spam_${Date.now()}@example.com`);
    const answer = page.waitForResponse("**/api/subscribe");
    await form.getByTestId("subscribe-submit").click();

    expect((await answer).status()).toBe(429);
    await expect(form.getByTestId("subscribe-error-msg")).toBeVisible();
  });

  test("Unsubscribe page handling with invalid token", async ({ page }) => {
    await page.goto("/letter/unsubscribe?token=invalid_token_123");
    await expect(page).toHaveURL(/\/letter\/unsubscribe/);
  });
});
