import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getInstagramDashboardData } from "@/lib/instagram/data";
import { formatIN } from "@/lib/instagram/format";
import {
  EmptySnapshot,
  InstagramHeader,
} from "@/components/admin/instagram/instagram-shell";
import { ReelsTable } from "@/components/admin/instagram/reels-table";

export const dynamic = "force-dynamic";

export default async function InstagramReelsPage() {
  const admin = await requirePermission("analytics", "read");
  if (!admin) redirect("/admin/login");

  const { report, reels, matchedCount, unmatchedReels } = await getInstagramDashboardData();

  return (
    <div className="space-y-6">
      <InstagramHeader
        activeHref="/admin/instagram/reels"
        title="Every reel"
        subtitle={
          report
            ? `${formatIN(reels.length)} reels · ${formatIN(matchedCount)} linked to pieces · ${formatIN(unmatchedReels.length)} unmatched`
            : "All collected Instagram reels."
        }
        readAt={report?.account.read_at ?? null}
        ok={report?.account.ok ?? true}
        note={report?.account.note}
      />

      {!report ? <EmptySnapshot /> : <ReelsTable reels={reels} />}
    </div>
  );
}
