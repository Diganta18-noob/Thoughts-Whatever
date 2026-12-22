"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/tracker";
import { posthog } from "@/lib/posthog-client";

interface ViewTrackerProps {
  pieceId: string;
  targetId: string;
  pieceProps?: {
    slug: string;
    kind: "DOCUMENTARY" | "RACHANA" | "BLOG";
    titleBn: string;
    seriesId?: string | null;
    seriesName?: string | null;
    seriesOrder?: number | null;
    category?: string | null;
    readingMinutes?: number;
    publishedAt?: Date | string | null;
  };
}

export function ViewTracker({ pieceId, pieceProps, targetId }: ViewTrackerProps) {

  useEffect(() => {
    // Track initial page view (Prisma)
    trackEvent({ pieceId, eventType: "view" });

    // Track PostHog piece / documentary / series opening event
    if (pieceProps) {
      const eventName =
        pieceProps.kind === "DOCUMENTARY"
          ? "documentary_opened"
          : pieceProps.kind === "RACHANA"
          ? "article_opened"
          : "episode_opened";

      posthog.capture(eventName, {
        piece_id: pieceId,
        slug: pieceProps.slug,
        content_type: pieceProps.kind,
        title_bn: pieceProps.titleBn,
        series_id: pieceProps.seriesId || undefined,
        series_name: pieceProps.seriesName || undefined,
        series_order: pieceProps.seriesOrder || undefined,
        reading_time_estimate: pieceProps.readingMinutes,
        published_at: pieceProps.publishedAt,
      });
    }

    const body = document.getElementById(targetId);
    if (!body) return;

    const scrollMilestones = new Set<number>();
    const measureReading = () => {
      const rect = body.getBoundingClientRect();
      if (rect.height <= 0 || rect.top >= window.innerHeight || document.hidden) return;

      const percentage = ((window.innerHeight - rect.top) / rect.height) * 100;

      const milestones = [25, 50, 75, 100] as const;
      for (const m of milestones) {
        if (percentage >= m && !scrollMilestones.has(m)) {

          scrollMilestones.add(m);
          trackEvent({
            pieceId,
            eventType: `scroll_${m}`,
            metadata: { scrollDepth: m },
          });

          if (pieceProps) {
            posthog.capture("reading_progress", {
              piece_id: pieceId,
              slug: pieceProps.slug,
              content_type: pieceProps.kind,
              progress_percentage: m,
              viewport_height: window.innerHeight,
            });

            if (m === 100) {
              const completeEvent =
                pieceProps.kind === "DOCUMENTARY"
                  ? "episode_completed"
                  : "article_completed";

              posthog.capture(completeEvent, {
                piece_id: pieceId,
                slug: pieceProps.slug,
                content_type: pieceProps.kind,
              });
            }
          }
        }
      }
    };

    let frame = 0;
    const scheduleMeasure = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measureReading();
      });
    };

    scheduleMeasure();
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure);
    document.addEventListener("visibilitychange", scheduleMeasure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      document.removeEventListener("visibilitychange", scheduleMeasure);
    };
  }, [pieceId, pieceProps, targetId]);

  return null;
}

