'use client';
import { useRouter } from 'next/navigation';
import React, { useState, useEffect } from "react";
import client from "@/lib/api/client";
import { useAuth } from "@/lib/AuthContext";
import { Bell, Heart, MessageCircle, UserPlus, ShoppingBag, ClipboardList, Check, Trash2, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { connectSocket, getSocket } from "@/lib/socket";
import { fromNow, fmtLongDate } from "@/lib/date";
import { isToday, isYesterday, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";
import { tx, txDate } from '@/lib/tx';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { notificationText } from '@/lib/notifications';
import UserIdentity from '@/components/ui/UserIdentity';

// ── Notification item type ────────────────────────────────────────────────────
interface NotificationItem {
  id: string;
  title: string;
  body?: string | null;
  title_am?: string | null;
  body_am?: string | null;
  type: string;
  created_at: string;
  is_read: boolean;
  link?: string | null;
  actor_name?: string | null;
  actor_avatar?: string | null;
  actor_business_name?: string | null;
  group_count?: number | null;
}

const TYPE_ICONS = {
  like:        Heart,
  comment:     MessageCircle,
  follow:      UserPlus,
  message:     MessageCircle,
  order:       ShoppingBag,
  task_update: ClipboardList,
  referral:    Gift,
};

const TYPE_COLORS = {
  like:        "text-destructive bg-destructive-subtle",
  comment:     "text-primary bg-primary-subtle",
  follow:      "text-primary bg-primary-subtle",
  message:     "text-success bg-success-subtle",
  order:       "text-brand-secondary bg-brand-secondary-subtle",
  task_update: "text-primary bg-primary-subtle",
  referral:    "text-primary bg-primary-subtle",
};

/**
 * The list endpoint answers { notifications, next_cursor }. The page used to
 * expect a bare list, so it always showed "all caught up" with nothing in it.
 */
export function notificationRows(data: unknown): NotificationItem[] {
  if (Array.isArray(data)) return data as NotificationItem[];
  const rows = (data as { notifications?: unknown } | null)?.notifications;
  return Array.isArray(rows) ? (rows as NotificationItem[]) : [];
}

/** The history shown at once; older ones load with "Show older". */
const HISTORY_DAYS = 7;
const OLDER_PAGE = 50;

/** Today, Yesterday, or the date. */
function dayHeading(iso: string): string {
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (isToday(d)) return tx('notifications.today', 'Today');
  if (isYesterday(d)) return tx('notifications.yesterday', 'Yesterday');
  return txDate(d, fmtLongDate(d), { month: 'long', day: 'numeric' });
}

function NotificationsView() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, authChecked } = useAuth();
  const [markingAll, setMarkingAll] = useState(false);
  // Older than the first 7 days: loaded on request, a page at a time.
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [noOlder, setNoOlder] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (user) {
      loadNotifications(user);
    } else if (authChecked && !user) {
      // Auth resolved but no user — clear the infinite spinner
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authChecked]);

  // Live updates via socket — prepend new notifications as they arrive
  useEffect(() => {
    connectSocket();
    const s = getSocket();
    const handler = (notif: NotificationItem) => {
      setNotifications(prev => [notif, ...prev]);
    };
    s.on("new_notification", handler);
    return () => { s.off("new_notification", handler); };
  }, []);

  const loadNotifications = async (currentUser: { id?: string } | null | undefined) => {
    const u = currentUser || user;
    if (!u) return;
    try {
      // The full last 7 days, newest first (it used to show only the 30 newest).
      const { data } = await client.get("/api/notifications", { params: { days: HISTORY_DAYS, limit: 500 } });
      setNotifications(notificationRows(data));
      setNoOlder(false);
    } catch (err: any) {
      toast.error(apiErrorMessage(err, tx('notifications.loadFailed', 'Failed to load notifications')));
    }
    setLoading(false);
  };

  const loadOlder = async () => {
    const oldest = notifications[notifications.length - 1];
    setLoadingOlder(true);
    try {
      const cursor = oldest?.created_at ?? new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
      const { data } = await client.get("/api/notifications", { params: { cursor, limit: OLDER_PAGE } });
      const rows = notificationRows(data);
      setNotifications(prev => [...prev, ...rows.filter(r => !prev.some(p => p.id === r.id))]);
      // No more when this page came back empty or the server says there's no next page.
      if (rows.length === 0 || (data && !Array.isArray(data) && !data.next_cursor)) setNoOlder(true);
    } catch (err: any) {
      toast.error(apiErrorMessage(err, tx('notifications.loadOlderFailed', 'Could not load older notifications')));
    }
    setLoadingOlder(false);
  };

  const markRead = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      try {
        await client.put(`/api/notifications/${notif.id}/read`);
        setNotifications(prev =>
          prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n)
        );
      } catch (err: any) {
        toast.error(apiErrorMessage(err, tx('notifications.markReadFailed', 'Failed to mark as read')));
      }
    }
    // Navigate to the action location
    if (notif.link) {
      router.push(notif.link);
    } else {
      // Fallback navigation by notification type
      const typeRoutes: Record<string, string> = {
        like: '/feed',
        comment: '/feed',
        follow: '/profile',
        order: '/orders',
        message: '/messages',
        referral: '/referral',
      };
      const route = typeRoutes[notif.type] || '/notifications';
      router.push(route);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await client.put("/api/notifications/read-all");
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      toast.success(t('notifications.markedAll'));
    } catch {
      toast.error(t('notifications.failedMarkAll'));
    }
    setMarkingAll(false);
  };

  const deleteNotif = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await client.delete(`/api/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch {
      toast.error(t('notifications.failedDelete'));
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="max-w-xl mx-auto">
      {/* Header */}
      <div data-page-guide="notif-header" className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl font-bold">{t('notifications.title')}</h1>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">{unreadCount}</span>
          )}
        </div>
        {unreadCount > 0 && (
          <Button data-page-guide="notif-mark-all" size="sm" variant="outline" onClick={markAllRead} disabled={markingAll} className="rounded-full text-xs gap-1.5">
            <Check className="w-3 h-3" />
            {markingAll ? t('notifications.marking') : t('notifications.markAllRead')}
          </Button>
        )}
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : !user ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4 text-center px-6">
          <div className="w-14 h-14 rounded-full bg-primary-subtle flex items-center justify-center">
            <Bell className="w-6 h-6 text-primary" />
          </div>
          <div>
            <p className="font-bold text-base">{t('notifications.signInTitle')}</p>
            <p className="text-sm text-muted-foreground mt-1">{t('notifications.signInText')}</p>
          </div>
          <a href="/login" className="h-10 px-6 rounded-xl bg-primary text-white font-semibold text-sm flex items-center hover:bg-primary-hover transition-colors">{t('notifications.signIn')}</a>
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-16">
          <Bell className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <h3 className="font-display text-lg font-bold">{t('notifications.allCaughtUp')}</h3>
          <p className="text-sm text-muted-foreground mt-1">{t('notifications.noNotifications')}</p>
          {!noOlder && (
            <Button size="sm" variant="outline" onClick={() => void loadOlder()} disabled={loadingOlder} className="mt-4 rounded-full text-xs">
              {loadingOlder ? t('paymentAccounts.loading') : t('notifications.showOlder')}
            </Button>
          )}
          {noOlder && <p className="mt-4 text-xs text-muted-foreground">{t('notifications.noOlder')}</p>}
        </div>
      ) : (
        <div className="space-y-1">
          {notifications.map((n, i) => {
            const text = notificationText(n);
            const day = dayHeading(n.created_at);
            const newDay = i === 0 || dayHeading(notifications[i - 1].created_at) !== day;
            const Icon = TYPE_ICONS[n.type as keyof typeof TYPE_ICONS] || Bell;
            const color = TYPE_COLORS[n.type as keyof typeof TYPE_COLORS] || "text-muted-foreground bg-secondary/50";
            const hasSenderIdentity = ['like', 'comment', 'follow'].includes(n.type) && Boolean(n.actor_name);
            return (
              <React.Fragment key={n.id}>
              {newDay && <h2 className="px-1 pb-1 pt-4 text-xs font-bold uppercase tracking-wider text-muted-foreground first:pt-0">{day}</h2>}
              {/* The row is one button; delete is a separate button beside it, not inside it (audit F-043). */}
              <div
                className={`relative rounded-xl transition-colors group
                  ${n.is_read
                    // Read rows differ by having no card and border; fading them failed contrast (WCAG 1.4.3).
                    ? "hover:bg-secondary/30"
                    : "bg-card border border-border/50 hover:bg-secondary/50 notif-unread-item"
                  }`}
              >
              <button
                type="button"
                onClick={() => markRead(n)}
                data-page-guide="notif-list"
                className="flex w-full items-start gap-3 p-3 rounded-xl text-left cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
              >
                {hasSenderIdentity ? (
                  <UserIdentity
                    size="xs"
                    displayName={n.actor_name ?? ''}
                    avatarUrl={n.actor_avatar ?? null}
                    businessName={n.actor_business_name ?? null}
                    className="shrink-0"
                  />
                ) : (
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${color}`}>
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}
                <span className="block flex-1 min-w-0 pr-6">
                  <span className="flex items-center gap-1.5 flex-wrap">
                    <span className="block text-sm font-medium leading-snug">{text.title}</span>
                    {/* Group count badge — e.g. "5 people liked your post" */}
                    {(n.group_count ?? 0) > 1 && (
                      <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary-subtle text-primary">
                        ×{n.group_count}
                      </span>
                    )}
                  </span>
                  {text.body && (
                    <span className="block text-xs text-muted-foreground mt-0.5 line-clamp-2">{text.body}</span>
                  )}
                  <span className="block text-xs text-muted-foreground mt-1">{fromNow(n.created_at)}</span>
                </span>
                {/* Unread dot */}
                {!n.is_read && (
                  <span data-page-guide="notif-unread" className="w-2 h-2 rounded-full bg-primary mt-2 shrink-0" aria-label={t('notifications.unread')} role="img" />
                )}
              </button>
                {/* Delete button — shows on hover or keyboard focus */}
                <button type="button" onClick={(e) => deleteNotif(e, n.id)}
                  className="absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                  title={t('notifications.delete')}
                  aria-label={t('notifications.delete')}>
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
              </React.Fragment>
            );
          })}
          <div className="flex justify-center pt-4">
            {noOlder ? (
              <p className="text-xs text-muted-foreground">{t('notifications.noOlder')}</p>
            ) : (
              <Button size="sm" variant="outline" onClick={() => void loadOlder()} disabled={loadingOlder} className="rounded-full text-xs">
                {loadingOlder ? t('paymentAccounts.loading') : t('notifications.showOlder')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}



export default function Notifications() {
  return <ErrorBoundary><NotificationsView /></ErrorBoundary>;
}
