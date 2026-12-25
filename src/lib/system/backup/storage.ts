import { isServerless } from "@/lib/runtime";
import fs from "fs";
import path from "path";
import { backupBucket } from "./bucket";
import { BackupManifest } from "./types";

export function getBackupsDir(): string {
  if (process.env.BACKUPS_PATH) {
    return process.env.BACKUPS_PATH;
  }
  if (isServerless()) {
    return path.join("/tmp", "backups");
  }
  return path.join(/* turbopackIgnore: true */ process.cwd(), "backups");
}

const BACKUPS_DIR = getBackupsDir();

export async function uploadFileToR2(localFilePath: string, remoteKey: string): Promise<boolean> {
  const bucket = backupBucket();
  if (!bucket) {
    console.warn("Backup storage is not configured. Skipping remote upload.");
    return false;
  }

  try {
    // Whole, not streamed: Workers cannot send a Node file stream.
    await bucket.put(remoteKey, fs.readFileSync(localFilePath));
    return true;
  } catch (err) {
    console.error(`Failed to upload ${localFilePath} to backup storage:`, err);
    return false;
  }
}

export async function cleanupLocalAndR2Backups(retentionDays = 30): Promise<{ localCleaned: number; r2Cleaned: number }> {
  let localCleaned = 0;
  let r2Cleaned = 0;

  // 1. Local retention
  if (fs.existsSync(/* turbopackIgnore: true */ BACKUPS_DIR)) {
    const dirs = fs.readdirSync(/* turbopackIgnore: true */ BACKUPS_DIR);
    if (dirs.length > 7) { // Safeguard: keep at least 7
      const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
      for (const dir of dirs) {
        const dirPath = path.join(/* turbopackIgnore: true */ BACKUPS_DIR, dir);
        const stat = fs.statSync(/* turbopackIgnore: true */ dirPath);
        if (stat.isDirectory() && stat.mtimeMs < cutoff) {
          fs.rmSync(dirPath, { recursive: true, force: true });
          localCleaned++;
        }
      }
    }
  }

  // 2. Remote retention
  const bucket = backupBucket();
  if (bucket) {
    try {
      const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
      for (const { key, uploaded } of await bucket.list()) {
        // Anything else in there was put there some other way; leave it.
        if (key.startsWith("backup_") && uploaded && uploaded.getTime() < cutoff) {
          await bucket.delete(key);
          r2Cleaned++;
        }
      }
    } catch (err) {
      console.error("Failed to clean old remote backups:", err);
    }
  }

  return { localCleaned, r2Cleaned };
}

export async function listR2Backups(): Promise<BackupManifest[]> {
  const bucket = backupBucket();
  if (!bucket) return [];

  try {
    const manifests: BackupManifest[] = [];
    await Promise.all(
      (await bucket.list("backup_"))
        .filter(({ key }) => key.endsWith("/manifest.json"))
        .map(async ({ key }) => {
          try {
            const body = await bucket.get(key);
            if (body) manifests.push(JSON.parse(body.toString("utf8")));
          } catch (err) {
            console.error(`Failed to fetch backup manifest ${key}:`, err);
          }
        }),
    );
    return manifests;
  } catch (err) {
    console.error("Failed to list remote backups:", err);
    return [];
  }
}

export async function downloadBackupFromR2(backupId: string, localDestDir: string): Promise<boolean> {
  const bucket = backupBucket();
  if (!bucket) {
    console.warn("Backup storage is not configured. Cannot download backup.");
    return false;
  }

  try {
    const files = await bucket.list(`${backupId}/`);
    if (files.length === 0) {
      console.warn(`No stored files found for backup ${backupId}`);
      return false;
    }

    fs.mkdirSync(localDestDir, { recursive: true });
    for (const { key } of files) {
      const body = await bucket.get(key);
      if (body) fs.writeFileSync(path.join(localDestDir, path.basename(key)), body);
    }
    return true;
  } catch (err) {
    console.error(`Failed to download backup ${backupId}:`, err);
    return false;
  }
}
