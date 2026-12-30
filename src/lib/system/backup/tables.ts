import type { Prisma } from "@prisma/client";

export type Row = Record<string, unknown>;

type Table = {
  name: string;
  /** Foreign keys. A row whose required parent is gone is dropped; an optional one is cleared. */
  parents?: { field: string; table: string; optional?: true; clear?: true }[];
  /** Nullable JSON columns, which Prisma will not accept a plain null for. */
  json?: string[];
  /** Left out of new backups. A restore keeps the rows already in the database. */
  skipBackup?: true;
};

const piece = { field: "pieceId", table: "Piece" };
const edition = { field: "editionId", table: "ReferenceEdition" };

/**
 * Everything a restore rewrites, parents before children. Backup and restore
 * both use this list. Deleting a piece also deletes its history, scans and
 * events, so any table that hangs off one of these must be here too.
 */
export const BACKUP_TABLES: Table[] = [
  { name: "Author" },
  { name: "Series" },
  { name: "Tag" },
  { name: "Subscriber" },
  { name: "Piece", parents: [{ field: "seriesId", table: "Series", clear: true }], json: ["reviewComments"] },
  { name: "Source", parents: [piece] },
  { name: "TimelineEvent", parents: [piece] },
  { name: "ArticleRevision", parents: [piece], json: ["metadata"] },
  { name: "SEOScan", parents: [{ ...piece, optional: true }], json: ["metrics"] },
  { name: "BrokenLink", parents: [{ ...piece, optional: true }] },
  // One row per reader action: it would outgrow the memory the nightly backup has.
  { name: "AnalyticsEvent", parents: [{ ...piece, clear: true }], json: ["metadata"], skipBackup: true },
  // Full history lives on Oracle; the website stores only the newest report and live reading.
  { name: "InstagramSnapshot", json: ["payload"], skipBackup: true },
  { name: "Media", json: ["metadata"] },
  { name: "MediaUsage", parents: [{ field: "mediaId", table: "Media" }] },
  { name: "ReferenceWork", parents: [{ field: "authorId", table: "Author", clear: true }] },
  { name: "ReferenceEdition", parents: [{ field: "workId", table: "ReferenceWork" }], json: ["readerManifest"] },
  { name: "ReferenceSource", parents: [edition] },
  { name: "ReferenceRights", parents: [edition] },
  { name: "ReferenceRightsLog", parents: [edition] },
  { name: "ReferenceAsset", parents: [edition], json: ["audioManifest"] },
  { name: "ReferenceTakedownClaim" },
];

/** Kept in the archive for reference, but never written back by a restore. */
export const ARCHIVE_ONLY_TABLES = ["AuditLog", "PromptLog", "Goal"];

/** Which authors and tags belong to which piece. Prisma keeps these in hidden tables. */
export type Links = { authorToPiece: { A: string; B: string }[]; pieceToTag: { A: string; B: string }[] };

type Delegate = {
  findMany(): Promise<Row[]>;
  deleteMany(): Promise<{ count: number }>;
  createMany(args: { data: Row[] }): Promise<{ count: number }>;
};

export function delegate(tx: Prisma.TransactionClient, name: string): Delegate {
  return (tx as unknown as Record<string, Delegate>)[name[0].toLowerCase() + name.slice(1)];
}

export async function readLinks(tx: Prisma.TransactionClient): Promise<Links> {
  return {
    authorToPiece: await tx.$queryRaw`SELECT "A", "B" FROM "_AuthorToPiece"`,
    pieceToTag: await tx.$queryRaw`SELECT "A", "B" FROM "_PieceToTag"`,
  };
}
