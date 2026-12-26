import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ARCHIVE_ONLY_TABLES, BACKUP_TABLES } from "@/lib/system/backup/tables";

const mockTables = Object.fromEntries(
  [...BACKUP_TABLES.map((table) => table.name), ...ARCHIVE_ONLY_TABLES].map((name) => [
    name[0].toLowerCase() + name.slice(1),
    { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn(), createMany: jest.fn() },
  ]),
);
const mockLinks = jest.fn().mockResolvedValue([]);
const mockWriteLinks = jest.fn();
jest.mock("@/lib/prisma", () => {
  const prisma = {
    ...mockTables,
    $queryRaw: (...args: unknown[]) => mockLinks(...args),
    $executeRaw: (...args: unknown[]) => mockWriteLinks(...args),
    $transaction: (work: (tx: unknown) => unknown) => work(prisma),
  };
  return { prisma };
});
jest.mock("@/lib/system/backup/storage", () => ({
  getBackupsDir: () => mockRoot,
  uploadFileToR2: jest.fn(),
  cleanupLocalAndR2Backups: jest.fn(),
}));

const mockRoot = fs.mkdtempSync(path.join(os.tmpdir(), "nightly-restore-test-"));
const { createBackup } = require("@/lib/system/backup/orchestrator");
const { restoreBackup } = require("@/lib/system/restore/orchestrator");

test("restores rows from the generated database archive and rejects corruption", async () => {
  const fixture = { id: "fixture-piece", slug: "test-restore" };
  mockTables.piece.findMany.mockResolvedValue([fixture]);
  for (const table of Object.values(mockTables)) {
    table.createMany.mockImplementation(({ data }) => ({ count: data.length }));
  }

  const backup = await createBackup("database", undefined, { includeAuth: false });
  expect(backup.status).toBe("SUCCESS");
  expect(await restoreBackup(backup.backupId, { scope: "database" })).toMatchObject({ databaseRowsRestored: 1 });
  expect(mockTables.piece.createMany).toHaveBeenCalledWith({ data: [fixture] });

  fs.appendFileSync(path.join(backup.localPath, "database.json.gz"), "corrupt");
  await expect(restoreBackup(backup.backupId, { scope: "database" })).rejects.toThrow("checksum");
});

test("restores author links, and an older archive keeps the current history", async () => {
  const { restoreDatabase } = require("@/lib/system/restore/database");
  mockWriteLinks.mockClear();
  mockTables.articleRevision.findMany.mockResolvedValue([{ id: "r1", pieceId: "p1" }, { id: "r2", pieceId: "gone" }]);
  await restoreDatabase({
    tables: { Piece: [{ id: "p1" }], Author: [{ id: "a1" }] },
    links: { authorToPiece: [{ A: "a1", B: "p1" }, { A: "a1", B: "gone" }], pieceToTag: [] },
  });
  expect(mockTables.articleRevision.createMany).toHaveBeenCalledWith({ data: [{ id: "r1", pieceId: "p1" }] });
  expect(mockWriteLinks.mock.calls[0].slice(1)).toEqual([["a1"], ["p1"]]);
});

test("visitor events stay out of the backup, and a restore keeps the current ones", async () => {
  const zlib = require("node:zlib");
  const { backupDatabase } = require("@/lib/system/backup/database");
  const { restoreDatabase } = require("@/lib/system/restore/database");
  const events = [{ id: "e1", pieceId: "p1" }, { id: "e2", pieceId: "gone" }];
  mockTables.piece.findMany.mockResolvedValue([{ id: "p1" }]);
  mockTables.articleRevision.findMany.mockResolvedValue([]);
  mockTables.analyticsEvent.findMany.mockResolvedValue(events);

  const { filePath } = await backupDatabase(mockRoot, false);
  const archive = JSON.parse(zlib.gunzipSync(fs.readFileSync(filePath)).toString());
  expect(archive.tables.Piece).toHaveLength(1);
  expect(archive.tables).not.toHaveProperty("AnalyticsEvent");

  mockTables.analyticsEvent.createMany.mockClear();
  await restoreDatabase(archive);
  expect(mockTables.analyticsEvent.createMany).toHaveBeenCalledWith({
    data: [{ id: "e1", pieceId: "p1" }, { id: "e2", pieceId: null }],
  });
});

test("every table that hangs off restored content is backed up", () => {
  const { Prisma } = jest.requireActual("@prisma/client");
  const covered = new Set(BACKUP_TABLES.map((table) => table.name));
  const missing = Prisma.dmmf.datamodel.models
    .filter((model: any) => !covered.has(model.name) && model.fields.some((f: any) => f.relationFromFields?.length && covered.has(f.type)))
    .map((model: any) => model.name);
  expect(missing).toEqual([]);
});

afterAll(() => fs.rmSync(mockRoot, { recursive: true, force: true }));
