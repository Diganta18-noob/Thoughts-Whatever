import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

test("the Vercel cron runs only the daily publisher", () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8"));

  expect(config.crons).toEqual([
    { path: "/api/cron/publish", schedule: "30 19 * * *" },
  ]);
  expect(existsSync(join(process.cwd(), "src/app/api/cron/automation/route.ts"))).toBe(false);
});
