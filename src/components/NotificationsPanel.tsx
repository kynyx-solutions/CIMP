"use client";
// The bell's drop-down: portal notifications shown in BoardUI's Notification Center.
// "New message" alerts go under Messages; decisions, reminders and the rest under Updates.
import {
  NotificationCenter, type NotificationCenterItem, type NotificationCenterStatus,
} from "@/components/application/notification-center/notification-center";

export type PortalNotification = { _id: string; title: string; message: string; type?: string; read: boolean; createdAt: string };

const STATUS: Record<string, NotificationCenterStatus> = { success: "success", error: "error", warning: "information", info: "information" };

function group(d: Date) {
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 86_400_000);
  return diff <= 0 ? "Today" : diff === 1 ? "Yesterday" : "Earlier";
}

function when(d: Date) {
  const m = Math.round((Date.now() - d.getTime()) / 60_000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function NotificationsPanel({ items, onMarkAllRead, className }: { items: PortalNotification[]; onMarkAllRead: () => void; className?: string }) {
  const notifications: NotificationCenterItem[] = items.map((n) => {
    const at = new Date(n.createdAt);
    return {
      id: n._id,
      category: /message/i.test(n.title) ? "mentions" : "system",
      group: group(at),
      title: n.title,
      description: n.message,
      timestamp: when(at),
      unread: !n.read,
      status: STATUS[n.type ?? "info"] ?? "neutral",
    };
  });
  return (
    <NotificationCenter notifications={notifications} onMarkAllRead={onMarkAllRead}
      emptyMessage="No notifications yet." className={className} />
  );
}
