import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getJobsWithRuns } from "@/lib/admin/jobs";
import { ScheduledJobsCenterPage, type ScheduledJob } from "./jobs-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scheduled jobs" };

export default async function JobsPage() {
  if (!(await requireAdmin())) redirect("/admin/login");

  const jobs = await getJobsWithRuns().catch(() => undefined);
  return <ScheduledJobsCenterPage initialJobs={jobs ? (JSON.parse(JSON.stringify(jobs)) as ScheduledJob[]) : undefined} />;
}
