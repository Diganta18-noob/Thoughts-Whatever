import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import { InstagramHeader } from "@/components/admin/instagram/instagram-shell";
import { LiveCounter } from "@/components/admin/instagram/live-counter";

export const dynamic = "force-dynamic";

export default async function InstagramLivePage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { live, reels } = await getInstagramDashboardData();
  const covers: Record<string, string> = {};
  for (const r of reels) {
    if (r.cover) covers[r.id] = r.cover;
  }

  return (
    <div className="space-y-6">
      <InstagramHeader
        activeHref="/admin/instagram/live"
        title="Live views"
        subtitle="Real-time view gains across @thoughts.whatever reels. Pauses automatically when this tab is hidden."
        readAt={live?.read_at ?? null}
        ok={live?.ok ?? true}
      />

      <LiveCounter initial={live} covers={covers} />
    </div>
  );
}
