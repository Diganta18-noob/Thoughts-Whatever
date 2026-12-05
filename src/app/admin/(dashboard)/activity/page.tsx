import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getActivityPage } from "@/lib/admin/activity";
import { ActivityFeedPage, type ActivityItem } from "./activity-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  if (!(await requireAdmin())) redirect("/admin/login");

  const data = await getActivityPage({ page: 1, limit: 25 }).catch(() => undefined);
  return (
    <ActivityFeedPage
      initial={data ? { activities: JSON.parse(JSON.stringify(data.activities)) as ActivityItem[], totalPages: data.pagination.totalPages || 1 } : undefined}
    />
  );
}
