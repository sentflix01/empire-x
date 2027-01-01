import i18n from 'i18next';
import client from '@/lib/api/client';

interface NotificationText { title: string; body?: string | null; title_am?: string | null; body_am?: string | null }

/** What a notification says in the language the app is in. Older ones were saved in English only. */
export function notificationText(n: NotificationText): { title: string; body: string } {
  return i18n.language?.startsWith('am') && n.title_am ? { title: n.title_am, body: n.body_am ?? '' } : { title: n.title, body: n.body ?? '' };
}

/**
 * Creates a notification for a specific user.
 */
export async function createNotification(userId: string, type: string, title: string, body?: string, link?: string) {
  if (!userId || !title) return;
  try {
    const res = await client.post('/api/notifications', {
      user_id: userId,
      type,
      title,
      body: body || '',
      link: link || '',
    });
    return res.data;
  } catch (e) {
    console.error('Failed to create notification:', e);
  }
}

