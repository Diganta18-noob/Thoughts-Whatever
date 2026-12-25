import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { siteConfig, absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "গোপনীয়তা নীতি — Privacy Policy",
  description: `${siteConfig.name} — পাঠক ও ব্যবহারকারীর গোপনীয়তা সংক্রান্ত নিয়মাবলী ও তথ্য সুরক্ষা নীতি।`,
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: `গোপনীয়তা নীতি (Privacy Policy) — ${siteConfig.name}`,
    description: `${siteConfig.name} প্রকাশনার পাঠকদের তথ্য সুরক্ষা ও গোপনীয়তা সংক্রান্ত নীতি।`,
    url: absoluteUrl("/privacy"),
  },
};

export default function PrivacyPage() {
  const privacyJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Privacy Policy — Thoughts Whatever",
    url: absoluteUrl("/privacy"),
    description: "Privacy policy and reader data handling practices for Thoughts Whatever publication.",
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <JsonLd data={privacyJsonLd} />
      <PageHeader
        labelEn="Privacy Policy"
        titleBn="গোপনীয়তা নীতি"
        descEn="How we respect and protect reader privacy"
      />

      <div className="mx-auto max-w-measure py-12">
        <div className="prose-bengali" lang="bn">
          <p>
            {siteConfig.name} পাঠকদের স্বাধীন ও নিরবচ্ছিন্ন পাঠের অভিজ্ঞতায় বিশ্বাসী। আমরা কোনো অপ্রয়োজনীয় ব্যক্তিগত তথ্য সংগ্রহ করি না এবং পাঠকদের গোপনীয়তাকে সর্বোচ্চ মর্যাদা দিই।
          </p>

          <h2>১. কোনো বাধ্যতামূলক অ্যাকাউন্ট নেই</h2>
          <p>
            {siteConfig.name}-এর যেকোনো রচনা, ব্লগ, তথ্যচিত্র, ধারাবাহিক বা সময়রেখা পড়ার জন্য কোনো পাঠক অ্যাকাউন্ট খোলার প্রয়োজন নেই। সমস্ত প্রকাশিত সাহিত্যকর্ম উন্মুক্ত ও অবিলম্বে পাঠযোগ্য।
          </p>

          <h2>২. ব্রাউজারের নিজস্ব সংরক্ষণাগার (Local Storage)</h2>
          <p>
            আপনি যখন কোনো লেখায় &ldquo;পরে পড়ব&rdquo; (Bookmarks) যোগ করেন অথবা কোনো লেখার কতটুকু পড়েছেন (Reading Progress) তা রেকর্ড হয়, আপনার বুকমার্ক এবং নিজের পড়ার অবস্থান কেবলমাত্র আপনার ডিভাইসের ব্রাউজার \`localStorage\`-এ সংরক্ষিত থাকে।
          </p>

          <h2>৩. নিউজলেটার ও ইমেল সংগ্রহ</h2>
          <p>
            আপনি যদি স্বেচ্ছায় আমাদের &ldquo;চিঠি&rdquo; (Newsletter)-তে আপনার ইমেল ঠিকানা জমা দেন, তবে তা শুধুমাত্র নতুন লেখা ও সম্পাদকের নোট পাঠানোর কাজে সুরক্ষিতভাবে ব্যবহৃত হয়। আমরা কখনোই কোনো তৃতীয় পক্ষের কাছে এই ইমেল ঠিকানা বিক্রি, ভাড়া বা হস্তান্তর করি না। প্রতিটি চিঠির নিচে থাকা &ldquo;Unsubscribe&rdquo; লিংকের মাধ্যমে যেকোনো সময় সহজেই সদস্যপদ প্রত্যাহার করা যায়।
          </p>

          <h2>৪. অ্যানালিটিক্স ও কুকিজ (Analytics & Cookies)</h2>
          <p>
            ওয়েবসাইটের গতি ও পাঠক অভিজ্ঞতা উন্নত করার জন্য আমরা পরিসংখ্যান সংগ্রহ করি। একটি অস্থায়ী ব্রাউজার সেশন আইডি ব্যবহার করে লেখার কতদূর পড়া হয়েছে এবং অনুচ্ছেদগুলি কতক্ষণ পর্দায় ছিল তা মাপা হয়। এই পরিমাপে পাঠকের টাইপ করা লেখা সংগ্রহ করা হয় না এবং ব্রাউজারের Do Not Track সেটিং মানা হয়। আমাদের ব্যবহৃত কুকিগুলি কেবলমাত্র আপনার পছন্দের থিম (\`tw_theme\`), ভাষা (\`tw_lang\`) এবং প্রশাসনিক সুরক্ষার জন্য নিবেদিত। কোনো বিজ্ঞাপন ট্র্যাকার বা ক্রস-সাইট প্রোফাইলিং কুকি আমাদের সাইটে নেই।
          </p>

          <h2>৫. তথ্যের নিরাপত্তা, সংরক্ষণ ও অধিকার</h2>
          <p>
            আমাদের ডেটাবেস এবং পরিকাঠামো আধুনিক TLS/SSL এনক্রিপশন ও সুরক্ষা প্রটোকলের আওতাভুক্ত। আপনার সংগৃহীত তথ্যের সম্পূর্ণ অপসারণ (Data Deletion) বা কোনো তথ্যের অধিকার সংক্রান্ত প্রশ্নের জন্য সরাসরি আমাদের সিকিউরিটি ডেস্কে ইমেল করতে পারেন: <a href="mailto:security@thoughtswhatever.in" className="text-accent underline">security@thoughtswhatever.in</a> অথবা আমাদের <a href="/contact" className="text-accent underline">যোগাযোগ পৃষ্ঠা</a> ব্যবহার করতে পারেন।
          </p>

          <h2>৬. প্রকাশনা ও আইনগত পরিচয়</h2>
          <p>
            {siteConfig.name} একটি স্বাধীন ডিজিটাল বাংলা সাহিত্য ও গবেষণা প্ল্যাটফর্ম। কোনো তৃতীয় পক্ষীয় বিজ্ঞাপন নেটওয়ার্কের সাথে আমাদের কোনো সংযোগ নেই।
          </p>
        </div>

        <div className="mt-12 border-t border-rule/50 pt-6 text-xs text-content-faint">
          <p>সর্বশেষ সংস্করণ: সেপ্টেম্বর ২০২৬ — {siteConfig.name} প্রকাশনা</p>
        </div>
      </div>
    </div>
  );
}
