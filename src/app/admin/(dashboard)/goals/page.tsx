import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getGoalsWithProgress } from "@/lib/admin/goals";
import { GoalsKPITrackingPage, type Goal } from "./goals-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editorial goals" };

export default async function GoalsPage() {
  if (!(await requireAdmin())) redirect("/admin/login");

  // Rendered with the data in one server trip; the client only refetches after edits.
  const goals = await getGoalsWithProgress().catch(() => undefined);
  return <GoalsKPITrackingPage initialGoals={goals ? (JSON.parse(JSON.stringify(goals)) as Goal[]) : undefined} />;
}
