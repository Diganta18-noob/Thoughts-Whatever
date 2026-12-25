"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/tracker";

/**
 * Measures where readers actually spend their attention inside a piece —
 * the long-form equivalent of Instagram's "average watch time" and retention
 * graph.
 *
 * Every paragraph, heading, quote, list, image and verse block inside the
 * article body is a "block". While the tab is visible and the reader has
 * interacted in the last 30 seconds, each block that sits in the reading band
 * of the screen (roughly the middle 70%) accrues time. A block that is only
 * partly on screen accrues in proportion to how much of the band it fills, so a
 * long paragraph is not over-counted.
 *
 * Nothing personal is collected: no cookies, no IP storage, no text the reader
 * types. Time is sent as increments every ~20 s and when the tab is hidden, so
 * a phone killing the tab loses at most a few seconds.
 */

const BLOCK_SELECTOR = "p, h2, h3, h4, blockquote, ul, ol, pre, figure, table, img";
const IDLE_AFTER_MS = 30_000;
const TICK_MS = 500;
const FLUSH_EVERY_MS = 60_000;
const BAND_TOP = 0.15;
const BAND_BOTTOM = 0.85;

function collectBlocks(container: HTMLElement): HTMLElement[] {
  const all = Array.from(container.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
  // Keep outermost blocks only — a <p> inside a <blockquote> belongs to the quote.
  return all.filter((el) => {
    let parent = el.parentElement;
    while (parent && parent !== container) {
      if (parent.matches(BLOCK_SELECTOR)) return false;
      parent = parent.parentElement;
    }
    return (el.textContent?.trim() || el.tagName === "IMG" || el.querySelector("img")) ? true : false;
  });
}

function snippet(el: HTMLElement): string {
  if (el.tagName === "IMG") return `[image] ${(el as HTMLImageElement).alt || ""}`.trim();
  const img = el.querySelector("img");
  const text = (el.textContent || "").replace(/\s+/g, " ").trim();
  if (!text && img) return `[image] ${img.alt || ""}`.trim();
  return text.slice(0, 90);
}

export function AttentionTracker({ pieceId, targetId }: { pieceId: string; targetId: string }) {
  useEffect(() => {
    if (typeof window === "undefined" || navigator.doNotTrack === "1") return;
    const container = document.getElementById(targetId);
    if (!container) return;

    const blocks = collectBlocks(container);
    if (blocks.length === 0) return;

    const pending = new Map<number, number>();
    let pendingActive = 0;
    let maxDepth = 0;
    let lastInteraction = Date.now();
    let lastTick = performance.now();
    let lastFlush = Date.now();
    let seq = 0;
    let layoutSent = false;

    const markActive = () => {
      lastInteraction = Date.now();
    };

    const tick = () => {
      const now = performance.now();
      const elapsed = Math.min(now - lastTick, 2000); // ignore long sleeps (laptop lid, throttled tab)
      lastTick = now;
      if (document.hidden || Date.now() - lastInteraction > IDLE_AFTER_MS) return;

      pendingActive += elapsed;
      const vh = window.innerHeight;
      const bandTop = vh * BAND_TOP;
      const bandBottom = vh * BAND_BOTTOM;
      const bandHeight = bandBottom - bandTop;

      blocks.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        const overlap = Math.min(rect.bottom, bandBottom) - Math.max(rect.top, bandTop);
        if (overlap <= 0 || rect.height === 0) return;
        // Share of the reading band this block occupies — splits the time fairly
        // between the blocks on screen together.
        const share = Math.min(1, overlap / bandHeight);
        pending.set(index, (pending.get(index) ?? 0) + elapsed * share);
      });

      const body = container.getBoundingClientRect();
      if (body.height > 0) {
        const depth = Math.round(Math.min(100, Math.max(0, ((vh - body.top) / body.height) * 100)));
        if (depth > maxDepth) maxDepth = depth;
      }
    };

    const flush = () => {
      if (pendingActive < 1000 && pending.size === 0) return;
      const blockMs: Record<string, number> = {};
      pending.forEach((ms, index) => {
        if (ms >= 100) blockMs[String(index)] = Math.round(ms);
      });
      seq += 1;
      trackEvent({
        pieceId,
        eventType: "attention",
        metadata: {
          activeMs: Math.round(pendingActive),
          depth: maxDepth,
          blocks: blockMs,
          total: blocks.length,
          seq,
          ...(layoutSent ? {} : { layout: blocks.map(snippet) }),
        },
      });
      layoutSent = true;
      pending.clear();
      pendingActive = 0;
      lastFlush = Date.now();
    };

    const interval = window.setInterval(() => {
      tick();
      if (Date.now() - lastFlush >= FLUSH_EVERY_MS) flush();
    }, TICK_MS);

    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };

    const activityEvents = ["scroll", "pointermove", "pointerdown", "keydown", "touchstart", "wheel"] as const;
    activityEvents.forEach((type) => window.addEventListener(type, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);

    return () => {
      window.clearInterval(interval);
      flush();
      activityEvents.forEach((type) => window.removeEventListener(type, markActive));
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [pieceId, targetId]);

  return null;
}
