import { requireAdmin } from "@/lib/auth";
import { getNotifications } from "@/lib/notifications";
import { NotificationsPage, type NotificationItem } from "./notifications-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

export default async function NotificationsRoute() {
  const admin = await requireAdmin();
  const data = admin
    ? await getNotifications({ adminUserId: admin.id, limit: 100 }).catch(() => undefined)
    : undefined;
  return (
    <NotificationsPage
      initial={data ? { items: JSON.parse(JSON.stringify(data.items)) as NotificationItem[], unreadCount: data.unreadCount } : undefined}
    />
  );
}
