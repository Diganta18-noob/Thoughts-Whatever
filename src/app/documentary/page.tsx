import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ArticleCard } from "@/components/pieces/article-card";
import { T } from "@/components/i18n/t";
import { piecePath } from "@/lib/nav";
import { JsonLd, breadcrumbJsonLd, collectionJsonLd, pageMetadata } from "@/lib/seo";
import { getRecentPieces, countPieces } from "@/lib/pieces";
import { Count } from "@/components/i18n/values";

export const revalidate = 86400;

const title = "তথ্যচিত্র";
const description = "গবেষণাভিত্তিক তথ্যচিত্র — সূত্র, কালরেখা ও সম্পূর্ণ লেখা সমেত।";

export const metadata: Metadata = pageMetadata({ title, description, path: "/documentary" });

export default async function DocumentaryPage() {
  const [pieces, total] = await Promise.all([
    getRecentPieces({ kind: "DOCUMENTARY", take: 40 }),
    countPieces("DOCUMENTARY"),
  ]);

  const [lead, ...rest] = pieces;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <JsonLd
        data={collectionJsonLd({
          path: "/documentary",
          name: title,
          description,
          items: pieces.map((piece) => ({ name: piece.titleBn, path: piecePath(piece.kind, piece.slug) })),
        })}
      />
      <JsonLd data={breadcrumbJsonLd([{ name: "মূল পাতা", path: "/" }, { name: title, path: "/documentary" }])} />
      <PageHeader
        labelEn="Documentary"
        titleBn="তথ্যচিত্র"
        descBn="প্রতিটি তথ্যচিত্রের সঙ্গে থাকে তার কালরেখা আর তথ্যসূত্র। কোথা থেকে কী জেনেছি, সেটা লুকিয়ে রাখার কিছু নেই।"
        descEn="Video, research notes, and sources"
        count={<Count k="common.count" value={total} />}
      />

      {pieces.length === 0 ? (
        <T
          as="p"
          k="empty.noDocumentaries"
          className="py-24 text-center text-bengali-base text-content-faint"
          bnClassName="font-bengali"
        />
      ) : (
        <>
          {lead && (
            <div className="border-b border-rule py-12">
              <ArticleCard piece={lead} variant="archive" layout="split" priority />
            </div>
          )}

          {rest.length > 0 && (
            <div className="grid gap-6 py-12 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((piece) => (
                <ArticleCard key={piece.slug} piece={piece} variant="archive" layout="stacked" />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
