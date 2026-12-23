import fs from "fs";
import path from "path";
import { v2 as cloudinary } from "cloudinary";
import { getBackupsDir, downloadBackupFromR2 } from "../backup/storage";
import { computeFileHash } from "../backup/verify";
import { restoreDatabase } from "./database";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const BACKUPS_ROOT = getBackupsDir();

export async function restoreBackup(backupId: string, options: { scope?: "full" | "database" | "media" | "content" } = {}) {
  const scope = options.scope || "full";
  const backupDir = path.join(BACKUPS_ROOT, backupId);

  if (!fs.existsSync(backupDir)) {
    const downloaded = await downloadBackupFromR2(backupId, backupDir);
    if (!downloaded) {
      throw new Error(`Backup folder ${backupId} not found locally and failed to download from R2.`);
    }
  }

  const manifestPath = path.join(backupDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest missing for backup ${backupId}.`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const restoredComponents: string[] = [];
  let databaseRowsRestored: number | undefined;

  // 1. Restore Database
  if (scope === "database" && !manifest.checksums?.["database.json.gz"]) {
    throw new Error("Backup manifest does not contain a database archive.");
  }
  if ((scope === "full" || scope === "database") && manifest.checksums["database.json.gz"]) {
    const dbBackupFile = path.join(backupDir, "database.json.gz");
    if (computeFileHash(dbBackupFile) !== manifest.checksums["database.json.gz"]) {
      throw new Error("Database archive checksum does not match the manifest.");
    }
    const zlib = await import("zlib");
    const compressed = fs.readFileSync(dbBackupFile);
    const decompressed = zlib.gunzipSync(compressed).toString("utf-8");
    const dbData = JSON.parse(decompressed);

    databaseRowsRestored = await restoreDatabase(dbData);
    restoredComponents.push("Database");
  }

  // 2. Restore Content Files
  if ((scope === "full" || scope === "content") && manifest.checksums["content.tar.gz"]) {
    const contentTar = path.join(backupDir, "content.tar.gz");
    if (fs.existsSync(contentTar)) {
      const tar = await import("tar");
      await tar.x({
        file: contentTar,
        cwd: process.cwd(),
      });
      restoredComponents.push("Content Files");
    }
  }

  return {
    backupId,
    timestamp: new Date().toISOString(),
    restoredComponents,
    databaseRowsRestored,
    status: "SUCCESS",
  };
}
