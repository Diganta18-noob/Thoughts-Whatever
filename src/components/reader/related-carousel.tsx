"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { piecePath } from "@/lib/nav";
import { formatDate, formatReading } from "@/lib/i18n/format";
import { useLanguage } from "@/components/providers/language-provider";
import type { PieceCardData } from "@/components/pieces/piece-card";

import { CoverImageFrame } from "@/components/media/cover-image-frame";
import { useCardHover } from "@/lib/hooks/use-card-hover";

export function RelatedCarousel({ pieces }: { pieces: PieceCardData[] }) {
  const { locale } = useLanguage();
  const { cardMotionProps } = useCardHover({ cardRise: -4 });

  if (pieces.length === 0) return null;

  return (
    <section className="py-12 border-t border-rule/60">
      <div className="mb-6">
        <span className="label !text-accent uppercase text-xs tracking-wider block mb-1" lang="en">
          Related Reading
        </span>
        <h3 className="font-bengali text-xl font-medium text-content" lang="bn">
          আরও পড়ুন
        </h3>
      </div>

      <div className="flex gap-5 overflow-x-auto pb-4 pt-1 snap-x scrollbar-thin">
        {pieces.map((piece) => (
          <motion.div
            key={piece.slug}
            {...cardMotionProps}
            className="snap-start shrink-0 w-64 rounded-xl border border-rule/60 bg-surface-raised/40 p-4 transition-all duration-300 flex flex-col justify-between hover:border-rule hover:bg-surface-raised/70"
          >
            {piece.coverImage && (
              <div className="relative mb-3">
                <CoverImageFrame
                  owner="piece"
                  slug={piece.slug}
                  coverImage={piece.coverImage}
                  aspect="aspect-[3/4]"
                  rounded="rounded-lg"
                  sizes="250px"
                  overlay
                />
              </div>
            )}

            <div>
              <h4
                className="font-bengali text-sm font-medium text-content leading-snug line-clamp-2 mb-2"
                lang="bn"
              >
                <Link href={piecePath(piece.kind, piece.slug)}>{piece.titleBn}</Link>
              </h4>

              <div className="flex items-center justify-between text-xs text-content-faint font-sans pt-2 border-t border-rule/40">
                <span>{piece.publishedAt && formatDate(piece.publishedAt, locale)}</span>
                <span>{formatReading(piece.readingMinutes, locale)}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
