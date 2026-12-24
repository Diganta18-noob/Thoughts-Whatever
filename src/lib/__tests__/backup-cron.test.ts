const createBackup = jest.fn();
const notify = jest.fn();
const updateJob = jest.fn();
jest.mock("@/lib/system/backup/orchestrator", () => ({ createBackup: (...args: unknown[]) => createBackup(...args) }));
jest.mock("@/lib/notifications", () => ({ createNotification: (...args: unknown[]) => notify(...args) }));
jest.mock("@/lib/prisma", () => ({ prisma: { scheduledJob: { updateMany: (...args: unknown[]) => updateJob(...args) } } }));

import { GET } from "@/app/api/cron/backup/route";

const run = (authorization?: string) =>
  GET(new Request("http://localhost/api/cron/backup", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  process.env.CRON_SECRET = "cron-secret";
  createBackup.mockReset(); notify.mockReset(); updateJob.mockReset().mockResolvedValue({ count: 1 });
  jest.spyOn(console, "error").mockImplementation(() => {});
});

test.each([undefined, "Bearer wrong"])("refuses the caller with authorization %s", async (authorization) => {
  expect((await run(authorization)).status).toBe(401);
  expect(createBackup).not.toHaveBeenCalled();
});

test("backs up the database without login details and records the run", async () => {
  createBackup.mockResolvedValue({ backupId: "b", status: "SUCCESS", r2Path: "b/manifest.json", manifest: {} });
  expect((await run("Bearer cron-secret")).status).toBe(200);
  expect(createBackup).toHaveBeenCalledWith("database", undefined, { includeAuth: false });
  expect(updateJob.mock.calls[0][0].data.lastRunAt).toBeInstanceOf(Date);
  expect(notify).not.toHaveBeenCalled();
});

test.each([
  ["reports a problem", () => createBackup.mockResolvedValue({ backupId: "b", status: "PARTIAL", errors: ["x"], manifest: {} })],
  ["was never uploaded", () => createBackup.mockResolvedValue({ backupId: "b", status: "SUCCESS", manifest: {} })],
  ["throws", () => createBackup.mockRejectedValue(new Error("x"))],
])("a backup that %s fails loudly and alerts the admin", async (_name, arrange) => {
  arrange();
  expect((await run("Bearer cron-secret")).status).toBe(500);
  expect(notify.mock.calls[0][0]).toMatchObject({ type: "job_failure", severity: "critical" });
  expect(updateJob).not.toHaveBeenCalled();
});
