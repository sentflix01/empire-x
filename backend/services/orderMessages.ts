/**
 * services/orderMessages.ts — telling the seller and the buyer about an order:
 * in-app notification and stored, retried email (NB-051; moved from
 * routes/directOrders.ts). No request or response in here.
 */
import pool from '../db/pool';
import logger from '../lib/logger';
import { queueEmail } from '../lib/emailOutbox';
import { getPrimaryFrontendUrl } from '../lib/frontendUrl';
import { emitNotification } from '../socket';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const orderUrl = (token: string) => `${getPrimaryFrontendUrl()}/order/${token}`;

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export async function notifyUser(userId: string | null, title: string, body: string, link: string): Promise<void> {
  if (!userId) return;
  try {
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1,'order',$2,$3,$4,false) RETURNING *`,
      [userId, title, body, link],
    );
    if (rows[0]) emitNotification(userId, rows[0] as Record<string, unknown>);
  } catch (err) { logger.warn({ err: (err as Error).message }, 'direct order notification failed'); }
}

export async function emailUser(userId: string | null, subject: string, html: string): Promise<void> {
  if (!userId) return;
  const { rows } = await pool.query<{ email: string }>('SELECT email FROM users WHERE id=$1', [userId]).catch(() => ({ rows: [] as Array<{ email: string }> }));
  // Stored and retried until sent (lib/emailOutbox.ts, audit NB-086).
  if (rows[0]?.email) await queueEmail(rows[0].email, subject, html, 'direct_order');
}

export async function emailBuyer(order: Record<string, unknown>, subject: string, html: string): Promise<void> {
  if (typeof order.buyer_email === 'string' && EMAIL_RE.test(order.buyer_email)) {
    await queueEmail(order.buyer_email, subject, html, 'direct_order');
  }
}
