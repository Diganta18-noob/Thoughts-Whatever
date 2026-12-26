/**
 * Wikidata id and English Wikipedia title for each author profile, keyed by
 * slug. They tell search engines and AI assistants which person a page is about.
 * Check an entry on Wikidata before adding it: namesakes are common, and
 * পীতাম্বর দাস is left out because only an unrelated politician is listed.
 */
const ENTITIES: Record<string, [wikidata: string, wikipedia: string]> = {
  "রবীন্দ্রনাথ-ঠাকুর": ["Q7241", "Rabindranath_Tagore"],
  "প্রভাতকুমার-মুখোপাধ্যায়": ["Q7252311", "Prabhat_Kumar_Mukhopadhyay"],
  "দীনবন্ধু-মিত্র": ["Q2075170", "Dinabandhu_Mitra"],
  "বিভূতিভূষণ-বন্দ্যোপাধ্যায়": ["Q2900953", "Bibhutibhushan_Bandyopadhyay"],
  "শরদিন্দু-বন্দ্যোপাধ্যায়": ["Q117737", "Sharadindu_Bandyopadhyay"],
  "mary-shelley": ["Q47152", "Mary_Shelley"],
  "মাইকেল-মধুসূদন-দত্ত": ["Q666864", "Michael_Madhusudan_Dutt"],
  "শরৎচন্দ্র-চট্টোপাধ্যায়": ["Q404622", "Sarat_Chandra_Chattopadhyay"],
  "প্যারীচাঁদ-মিত্র": ["Q288769", "Peary_Chand_Mitra"],
  "মানিক-বন্দ্যোপাধ্যায়": ["Q3115772", "Manik_Bandopadhyay"],
  "বঙ্কিমচন্দ্র-চট্টোপাধ্যায়": ["Q377881", "Bankim_Chandra_Chatterjee"],
  "fyodor-dostoevsky": ["Q991", "Fyodor_Dostoevsky"],
  "মহাশ্বেতা-দেবী": ["Q144391", "Mahasweta_Devi"],
};

const bySlug = new Map(
  Object.entries(ENTITIES).map(([slug, entity]) => [slug.normalize("NFC"), entity]),
);

export function authorSameAs(slug: string): string[] | undefined {
  const entity = bySlug.get(slug.normalize("NFC"));
  return entity && [
    `https://www.wikidata.org/wiki/${entity[0]}`,
    `https://en.wikipedia.org/wiki/${entity[1]}`,
  ];
}
