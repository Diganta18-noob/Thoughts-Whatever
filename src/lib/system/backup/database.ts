import fs from "fs";
import path from "path";
import zlib from "zlib";
import { prisma } from "@/lib/prisma";
import { ARCHIVE_ONLY_TABLES, BACKUP_TABLES, delegate, readLinks, type Row } from "./tables";

export async function backupDatabase(targetDir: string, includeAuth = true): Promise<{
  filePath: string;
  tableCount: number;
  totalRows: number;
  sizeBytes: number;
}> {
  const jsonBackupPath = path.join(targetDir, "database.json.gz");

  // One transaction, so every table is read as of the same moment.
  const { tables, links } = await prisma.$transaction(
    async (tx) => {
      const tables: Record<string, Row[]> = {};
      for (const { name, skipBackup } of BACKUP_TABLES) {
        if (!skipBackup) tables[name] = await delegate(tx, name).findMany();
      }
      for (const name of ARCHIVE_ONLY_TABLES) tables[name] = await delegate(tx, name).findMany();
      if (includeAuth) {
        tables.AdminUser = await tx.adminUser.findMany();
        tables.RefreshToken = await tx.refreshToken.findMany();
      }
      return { tables, links: await readLinks(tx) };
    },
    { isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 60_000 },
  );

  const databaseData = { exportedAt: new Date().toISOString(), version: "2.0", tables, links };
  const totalRows = Object.values(tables).reduce((total, rows) => total + rows.length, 0);

  // JSON has no BigInt; file sizes are stored as text and read back by Prisma.
  const rawJson = JSON.stringify(databaseData, (_key, value) => (typeof value === "bigint" ? String(value) : value));
  const compressed = zlib.gzipSync(Buffer.from(rawJson, "utf-8"));

  fs.writeFileSync(jsonBackupPath, compressed);
  const stat = fs.statSync(jsonBackupPath);

  return {
    filePath: jsonBackupPath,
    tableCount: Object.keys(tables).length,
    totalRows,
    sizeBytes: stat.size,
  };
}
