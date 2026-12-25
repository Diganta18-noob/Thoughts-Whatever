import { prisma } from "@/lib/prisma";

const DEFAULT_JOBS = [
  {
    name: "Nightly Backup & Sync",
    description: "Executes full PostgreSQL database dump, upload to Cloudflare R2, and catalog sync.",
    schedule: "0 1 * * *",
    status: "IDLE" as const,
    enabled: true,
  },
  {
    name: "Automated SEO & Link Integrity Scan",
    description: "Scans all published articles for broken links, heading depth, missing meta, and duplicate titles.",
    schedule: "0 3 * * *",
    status: "IDLE" as const,
    enabled: true,
  },
  {
    name: "Analytics & Reading Aggregation",
    description: "Aggregates milestone reading scroll depths, session milestones, and daily active reader counts.",
    schedule: "*/30 * * * *",
    status: "IDLE" as const,
    enabled: false,
  },
  {
    name: "Media Usage Verification",
    description: "Audits Cloudinary asset usage across pieces, author portraits, and series banners to identify unused media.",
    schedule: "0 6 * * 0",
    status: "IDLE" as const,
    enabled: false,
  },
  {
    name: "Sitemap & RSS Regeneration",
    description: "Revalidates sitemap.xml and feeds to ensure search engines receive fresh published pieces.",
    schedule: "0 */4 * * *",
    status: "IDLE" as const,
    enabled: false,
  },
];

/** Scheduled jobs with their latest runs. Shared by the API route and the server page. */
export async function getJobsWithRuns() {
  // Seed default jobs if none exist
  const existingCount = await prisma.scheduledJob.count();
  if (existingCount === 0) {
    for (const job of DEFAULT_JOBS) {
      await prisma.scheduledJob.create({ data: job }).catch(() => {});
    }
  }

  const jobs = await prisma.scheduledJob.findMany({
    include: {
      executions: {
        orderBy: { startedAt: "desc" },
        take: 5,
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return jobs;
}
