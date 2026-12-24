import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BACKUP_TABLES, delegate, readLinks, type Links, type Row } from "../backup/tables";

type Archive = { tables?: Record<string, Row[]>; links?: Links };

/**
 * Replaces the site's content with an archive's, all or nothing.
 *
 * Older archives lack some tables. Those keep their current rows: clearing the
 * pieces would otherwise delete history and links the archive cannot replace.
 */
export async function restoreDatabase(archive: Archive): Promise<number> {
  const archived = archive.tables ?? {};
  if (!BACKUP_TABLES.some(({ name }) => Array.isArray(archived[name]))) {
    throw new Error("Database archive contains no supported tables.");
  }

  return prisma.$transaction(
    async (tx) => {
      const links = archive.links ?? (await readLinks(tx));
      const rows: Record<string, Row[]> = {};
      const ids: Record<string, Set<unknown>> = {};

      for (const { name, parents = [], json = [] } of BACKUP_TABLES) {
        const source = Array.isArray(archived[name]) ? archived[name] : await delegate(tx, name).findMany();
        rows[name] = source.flatMap((original) => {
          const row = { ...original };
          for (const { field, table, optional, clear } of parents) {
            const missing = row[field] != null && !ids[table].has(row[field]);
            if (missing && clear) row[field] = null;
            else if (missing || (row[field] == null && !optional && !clear)) return [];
          }
          for (const field of json) if (row[field] === null) row[field] = Prisma.DbNull;
          return [row];
        });
        ids[name] = new Set(rows[name].map((row) => row.id));
      }

      for (const { name } of [...BACKUP_TABLES].reverse()) await delegate(tx, name).deleteMany();

      let restored = 0;
      for (const { name } of BACKUP_TABLES) {
        if (rows[name].length === 0) continue;
        const { count } = await delegate(tx, name).createMany({ data: rows[name] });
        if (count !== rows[name].length) {
          throw new Error(`Expected to restore ${rows[name].length} ${name} rows, wrote ${count}.`);
        }
        if (Array.isArray(archived[name])) restored += count;
      }

      const authorToPiece = links.authorToPiece.filter(({ A, B }) => ids.Author.has(A) && ids.Piece.has(B));
      const pieceToTag = links.pieceToTag.filter(({ A, B }) => ids.Piece.has(A) && ids.Tag.has(B));
      await tx.$executeRaw`INSERT INTO "_AuthorToPiece" ("A", "B")
        SELECT * FROM unnest(${authorToPiece.map((l) => l.A)}::text[], ${authorToPiece.map((l) => l.B)}::text[])`;
      await tx.$executeRaw`INSERT INTO "_PieceToTag" ("A", "B")
        SELECT * FROM unnest(${pieceToTag.map((l) => l.A)}::text[], ${pieceToTag.map((l) => l.B)}::text[])`;

      return restored;
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}
