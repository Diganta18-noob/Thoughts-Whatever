const send = jest.fn();
jest.mock("@aws-sdk/client-s3", () => {
  const command = (type: string) => class { type = type; constructor(public input: unknown) {} };
  return {
    S3Client: class { send = (c: unknown) => send(c); },
    ListObjectsV2Command: command("list"), DeleteObjectCommand: command("delete"),
    PutObjectCommand: command("put"), GetObjectCommand: command("get"),
  };
});
import { cleanupLocalAndR2Backups } from "@/lib/system/backup/storage";

test("removes only nightly backups older than the limit", async () => {
  Object.assign(process.env, { R2_ACCOUNT_ID: "a", R2_ACCESS_KEY_ID: "b", R2_SECRET_ACCESS_KEY: "c", R2_BACKUP_BUCKET_NAME: "d", BACKUPS_PATH: "/nonexistent" });
  const old = new Date(Date.now() - 40 * 864e5);
  send.mockImplementation(async (c: { type: string }) => c.type === "list" ? { Contents: [
    { Key: "backup_old/database.json.gz", LastModified: old },
    { Key: "backup_new/database.json.gz", LastModified: new Date() },
    { Key: "auto-backups/database-latest.json", LastModified: old },
  ] } : {});
  await cleanupLocalAndR2Backups(30);
  expect(send.mock.calls.map(([c]) => c).filter((c) => c.type === "delete").map((c) => c.input.Key)).toEqual(["backup_old/database.json.gz"]);
});
