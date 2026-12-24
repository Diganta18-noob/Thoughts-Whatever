import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { prisma } from "@/lib/prisma";
import { logAuditEvent } from "@/lib/audit";
import { logActivity } from "@/lib/activity";
import { piecePath, type PieceKindKey } from "@/lib/nav";
import { stripMarkdown } from "@/lib/markdown";

export interface SEOScanIssue {
  type:
    | "meta_description"
    | "title_length"
    | "image_alt"
    | "headings"
    | "broken_link"
    | "duplicate_title"
    | "thin_content";
  severity: "critical" | "warning" | "info";
  message: string;
  field?: string;
}

type CategoryScores = {
  metaTags: number;
  contentStructure: number;
  linkHealth: number;
  imageOptimization: number;
};

export interface SEOScanResult {
  overallScore: number;
  totalPiecesScanned: number;
  brokenLinksCount: number;
  criticalIssuesCount: number;
  warningIssuesCount: number;
  scannedAt: string;
  categoryScores: CategoryScores;
  brokenLinks: Array<{
    id: string;
    url: string;
    sourceTitle?: string | null;
    pieceId?: string | null;
    statusCode?: number | null;
    reason: string;
    ignored: boolean;
    lastChecked: string;
  }>;
  scannedPieces: Array<{
    pieceId: string;
    titleBn: string;
    slug: string;
    score: number;
    issues: SEOScanIssue[];
  }>;
}

const MD_LINK_REGEX = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
const MD_IMAGE_REGEX = /!\[([^\]]*)\]\(([^)]+)\)/g;

/** Descriptions a content script generated from a template rather than a person. */
const TEMPLATE_DESCRIPTION = /পড়ুন সম্পূর্ণ পাঠ ও বিশ্লেষণ/;

/** Long-form literary pages rarely rank under ~300 words; 800+ is the goal. */
export const THIN_CONTENT_WORDS = 300;
export const TARGET_WORDS = 800;

export function countWords(markdown: string) {
  return stripMarkdown(markdown || "").split(/\s+/).filter(Boolean).length;
}

const EXTERNAL_CHECK_TIMEOUT_MS = 6000;
const EXTERNAL_CHECK_LIMIT = 40;

function isPublicAddress(address: string) {
  const [a, b, c] = address.split(".").map(Number);
  return !(
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}

async function requestPublicLink(input: string, method: "HEAD" | "GET", signal: AbortSignal) {
  let url = new URL(input);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username || url.password || url.port
    ) throw new Error("Unsupported link target");

    const { address } = await lookup(url.hostname, { family: 4 });
    if (!isPublicAddress(address)) throw new Error("Non-public link target");

    const request = url.protocol === "https:" ? httpsRequest : httpRequest;
    const { status, location } = await new Promise<{ status: number; location?: string }>((resolve, reject) => {
      const req = request(url, {
        method,
        signal,
        agent: false,
        family: 4,
        // Pin the validated address while keeping the URL hostname for TLS and Host.
        lookup: (_hostname, _options, callback) => callback(null, address, 4),
      }, (res) => {
        resolve({ status: res.statusCode ?? 502, location: res.headers.location });
        res.destroy();
      });
      req.on("error", reject);
      req.end();
    });

    if (location && [301, 302, 303, 307, 308].includes(status)) {
      url = new URL(location, url);
      continue;
    }
    return status;
  }
  throw new Error("Too many redirects");
}

async function checkUrl(url: string): Promise<{ ok: boolean; status?: number; reason?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTERNAL_CHECK_TIMEOUT_MS);
  try {
    let status = await requestPublicLink(url, "HEAD", controller.signal);
    if (status === 405 || status === 403 || status === 501) {
      status = await requestPublicLink(url, "GET", controller.signal);
    }
    return status >= 400 ? { ok: false, status, reason: `HTTP ${status}` } : { ok: true, status };
  } catch {
    return { ok: false, reason: controller.signal.aborted ? "Timed out" : "Unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Overall score: content counts double, and length caps the result — a page
 * Google won't rank can't be "healthy" however tidy its tags are. Matches the
 * Content Health caps (under 300 words ≤ 49, under 800 ≤ 79).
 */
function overallScore(c: CategoryScores, wordCount: number) {
  const raw = Math.round((c.metaTags + c.contentStructure * 2 + c.linkHealth + c.imageOptimization) / 5);
  if (wordCount < THIN_CONTENT_WORDS) return Math.min(raw, 49);
  if (wordCount < TARGET_WORDS) return Math.min(raw, 79);
  return raw;
}

type PieceScan = {
  score: number;
  issues: SEOScanIssue[];
  categories: CategoryScores;
  wordCount: number;
  links: string[];
  imagesCount: number;
};

/** Pure scoring of one piece — no I/O, so it is unit-testable. */
export function scorePiece(
  p: { titleBn: string; bodyBn: string; coverImage: string | null; seoDescription: string | null },
  duplicateOf?: string,
): PieceScan {
  const issues: SEOScanIssue[] = [];
  const categories: CategoryScores = { metaTags: 100, contentStructure: 100, linkHealth: 100, imageOptimization: 100 };

  // Meta description
  const desc = p.seoDescription?.trim() ?? "";
  if (!desc) {
    categories.metaTags -= 40;
    issues.push({ type: "meta_description", severity: "warning", field: "seoDescription",
      message: "No meta description — the page falls back to the first lines of the text" });
  } else if (TEMPLATE_DESCRIPTION.test(desc)) {
    categories.metaTags -= 50;
    issues.push({ type: "meta_description", severity: "warning", field: "seoDescription",
      message: "Meta description is the generic template — write one specific to this piece" });
  } else if (desc.length < 50 || desc.length > 160) {
    categories.metaTags -= 20;
    issues.push({ type: "meta_description", severity: "warning", field: "seoDescription",
      message: `Meta description is ${desc.length} characters; aim for 50–160` });
  }

  // Title
  if (p.titleBn.trim().length < 3) {
    categories.metaTags -= 20;
    issues.push({ type: "title_length", severity: "warning", field: "titleBn", message: "Title is very short" });
  }
  if (duplicateOf) {
    categories.contentStructure -= 30;
    issues.push({ type: "duplicate_title", severity: "critical", field: "titleBn",
      message: `Same title as “${duplicateOf}” — searchers can't tell them apart` });
  }

  // Length — the single biggest ranking factor for this site.
  const wordCount = countWords(p.bodyBn);
  if (wordCount < THIN_CONTENT_WORDS) {
    categories.contentStructure -= 60;
    issues.push({ type: "thin_content", severity: "critical", field: "bodyBn",
      message: `Only ${wordCount} words — pages under ${THIN_CONTENT_WORDS} words rarely rank` });
  } else if (wordCount < TARGET_WORDS) {
    categories.contentStructure -= 25;
    issues.push({ type: "thin_content", severity: "warning", field: "bodyBn",
      message: `${wordCount} words — expand towards ${TARGET_WORDS}+ to compete in search` });
  }

  // Headings help long pieces; only flag when the piece is long enough to need them.
  if (wordCount >= TARGET_WORDS && !/^\s{0,3}#{2,3}\s/m.test(p.bodyBn)) {
    categories.contentStructure -= 10;
    issues.push({ type: "headings", severity: "info", message: "Long piece with no ## section headings" });
  }

  // Images
  if (!p.coverImage) {
    categories.imageOptimization -= 40;
    issues.push({ type: "image_alt", severity: "warning", field: "coverImage",
      message: "No cover image — shares on WhatsApp/Facebook show no picture" });
  }
  const bodyImages = [...(p.bodyBn || "").matchAll(MD_IMAGE_REGEX)];
  const missingAlt = bodyImages.filter((m) => !m[1]?.trim()).length;
  if (missingAlt > 0) {
    categories.imageOptimization -= Math.min(60, missingAlt * 20);
    issues.push({ type: "image_alt", severity: "warning", message: `${missingAlt} body image(s) have no alt text` });
  }

  // Link syntax (reachability is checked separately, with network access)
  const links: string[] = [];
  for (const match of (p.bodyBn || "").matchAll(MD_LINK_REGEX)) {
    try {
      const parsed = new URL(match[2]);
      if (["http:", "https:"].includes(parsed.protocol)) links.push(match[2]);
    } catch {
      categories.linkHealth -= 25;
      issues.push({ type: "broken_link", severity: "critical", message: `Malformed link: ${match[2]}` });
    }
  }

  for (const key of Object.keys(categories) as (keyof CategoryScores)[]) {
    categories[key] = Math.max(0, Math.min(100, categories[key]));
  }
  const score = overallScore(categories, wordCount);

  return { score, issues, categories, wordCount, links, imagesCount: bodyImages.length };
}

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
}

export async function runSEOAndBrokenLinkAudit(admin?: { id: string; email: string; nameBn?: string | null }): Promise<SEOScanResult> {
  const pieces = await prisma.piece.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, slug: true, kind: true, titleBn: true, bodyBn: true, coverImage: true, seoDescription: true },
    orderBy: { publishedAt: "desc" },
  });

  const titles = new Map<string, string>();
  const scans = pieces.map((p) => {
    const key = p.titleBn.trim().toLowerCase();
    const duplicateOf = titles.get(key);
    if (!duplicateOf) titles.set(key, p.titleBn);
    return { piece: p, scan: scorePiece(p, duplicateOf) };
  });

  // Reachability check for outbound links, de-duplicated and capped so the run stays fast.
  const uniqueLinks = [...new Set(scans.flatMap((s) => s.scan.links))].slice(0, EXTERNAL_CHECK_LIMIT);
  const linkResults = new Map<string, Awaited<ReturnType<typeof checkUrl>>>();
  for (let i = 0; i < uniqueLinks.length; i += 8) {
    const batch = uniqueLinks.slice(i, i + 8);
    const results = await Promise.all(batch.map(checkUrl));
    batch.forEach((url, idx) => linkResults.set(url, results[idx]));
  }

  const brokenFound: Array<{ url: string; pieceId: string; sourceTitle: string; reason: string; statusCode?: number }> = [];
  for (const { piece, scan } of scans) {
    for (const url of scan.links) {
      const result = linkResults.get(url);
      if (result && !result.ok) {
        scan.categories.linkHealth = Math.max(0, scan.categories.linkHealth - 25);
        scan.issues.push({ type: "broken_link", severity: "critical", message: `Broken link (${result.reason}): ${url}` });
        brokenFound.push({ url, pieceId: piece.id, sourceTitle: piece.titleBn, reason: result.reason ?? "Broken", statusCode: result.status });
      }
    }
    scan.score = overallScore(scan.categories, scan.wordCount);
  }

  const scannedAt = new Date();
  await prisma.$transaction(
    scans.map(({ piece, scan }) =>
      prisma.sEOScan.create({
        data: {
          pieceId: piece.id,
          url: piecePath(piece.kind as PieceKindKey, piece.slug),
          score: scan.score,
          issues: scan.issues as any,
          metrics: { ...scan.categories, wordCount: scan.wordCount, imagesCount: scan.imagesCount, linksCount: scan.links.length },
          scannedAt,
        },
      }),
    ),
  );

  // Keep only the latest scan per piece; older rows are what used to show every piece twice.
  await prisma.sEOScan.deleteMany({ where: { scannedAt: { lt: scannedAt } } });

  for (const b of brokenFound) {
    const existing = await prisma.brokenLink.findFirst({ where: { url: b.url, pieceId: b.pieceId } });
    if (existing) {
      await prisma.brokenLink.update({ where: { id: existing.id }, data: { reason: b.reason, statusCode: b.statusCode ?? null, lastChecked: scannedAt } });
    } else {
      await prisma.brokenLink.create({
        data: { url: b.url, pieceId: b.pieceId, sourceType: "Piece", sourceTitle: b.sourceTitle, reason: b.reason, statusCode: b.statusCode ?? null },
      });
    }
  }
  // Links that now respond are no longer broken.
  const healthy = [...linkResults.entries()].filter(([, r]) => r.ok).map(([url]) => url);
  if (healthy.length) await prisma.brokenLink.deleteMany({ where: { url: { in: healthy } } });

  const result = await buildResult();

  if (admin) {
    await logAuditEvent({
      action: "seo.audit_executed",
      summary: `SEO scan of ${pieces.length} published pieces (score ${result.overallScore}/100)`,
      adminId: admin.id,
      adminEmail: admin.email,
    });
    await logActivity({
      type: "seo.audit_executed",
      summary: `SEO scan finished (${result.overallScore}/100)`,
      actorId: admin.id,
      actorEmail: admin.email,
      actorName: admin.nameBn || "Admin",
    });
  }

  return result;
}

async function buildResult(): Promise<SEOScanResult> {
  // One row per piece: the latest scan for each currently published piece.
  const scans = await prisma.sEOScan.findMany({
    where: { piece: { status: "PUBLISHED" } },
    orderBy: { scannedAt: "desc" },
    distinct: ["pieceId"],
    include: { piece: { select: { id: true, slug: true, titleBn: true } } },
  });
  const brokenLinks = await prisma.brokenLink.findMany({ orderBy: { lastChecked: "desc" }, take: 100 });

  const categoriesOf = (metrics: unknown): CategoryScores => {
    const m = (metrics ?? {}) as Partial<CategoryScores>;
    return {
      metaTags: m.metaTags ?? 0,
      contentStructure: m.contentStructure ?? 0,
      linkHealth: m.linkHealth ?? 0,
      imageOptimization: m.imageOptimization ?? 0,
    };
  };
  const cats = scans.map((s) => categoriesOf(s.metrics));
  const allIssues = scans.flatMap((s) => ((s.issues as unknown as SEOScanIssue[]) ?? []));

  const sorted = [...scans].sort((a, b) => a.score - b.score);

  return {
    overallScore: average(scans.map((s) => s.score)),
    totalPiecesScanned: scans.length,
    brokenLinksCount: brokenLinks.filter((l) => !l.ignored).length,
    criticalIssuesCount: allIssues.filter((i) => i.severity === "critical").length,
    warningIssuesCount: allIssues.filter((i) => i.severity === "warning").length,
    scannedAt: (scans[0]?.scannedAt ?? new Date()).toISOString(),
    categoryScores: {
      metaTags: average(cats.map((c) => c.metaTags)),
      contentStructure: average(cats.map((c) => c.contentStructure)),
      linkHealth: average(cats.map((c) => c.linkHealth)),
      imageOptimization: average(cats.map((c) => c.imageOptimization)),
    },
    brokenLinks: brokenLinks.map((b) => ({
      id: b.id,
      url: b.url,
      sourceTitle: b.sourceTitle,
      pieceId: b.pieceId,
      statusCode: b.statusCode,
      reason: b.reason,
      ignored: b.ignored,
      lastChecked: b.lastChecked.toISOString(),
    })),
    scannedPieces: sorted.map((s) => ({
      pieceId: s.pieceId || "",
      titleBn: s.piece?.titleBn || "Article",
      slug: s.piece?.slug || "",
      score: s.score,
      issues: (s.issues as unknown as SEOScanIssue[]) || [],
    })),
  };
}

export async function getLatestSEOAudit(): Promise<SEOScanResult | null> {
  const count = await prisma.sEOScan.count();
  if (count === 0) return null;
  return buildResult();
}
