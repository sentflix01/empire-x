/**
 * lib/appointmentReminders.ts — a reminder about a day before each booking
 * (Health & Medical audit F-006). Reminders improve attendance: in the
 * randomised trials pooled by a 2016 systematic review, the odds of attending
 * were 1.62 times higher with text reminders.
 *
 * Each booking is claimed with one UPDATE … RETURNING, so a reminder is sent
 * once even when two runs overlap. It goes by email to the address given at
 * booking, and to signed-in customers in the app and on Telegram when linked.
 * The private booking link is not in it (only its hash is stored). No health
 * details exist to include. Behind the flag appointment_reminders.
 */
import pool from '../db/pool';
import logger from './logger';
import { isEnabled } from './featureFlags';
import { sendCustomEmail } from '../utils/mailer';
import { emailLanguage, escapeHtml } from './emailText';
import { appointmentReminderEmail } from './orderEmails';
import { emitNotification } from '../socket';
import { notifyUser as telegramNotify } from '../routes/telegram';
import { BOOKING_TIME_ZONE } from './roomAvailability';

export const REMINDER_HOURS_BEFORE = 24;
const BOOKED = ['requested', 'awaiting_payment', 'payment_reported', 'paid', 'confirmed'];

/** Sends due reminders; returns how many bookings were reminded. */
export async function sendAppointmentReminders(now = new Date()): Promise<number> {
  if (!(await isEnabled('appointment_reminders', null))) return 0;
  const { rows } = await pool.query<{ id: string; buyer_id: string | null; buyer_email: string | null; buyer_name: string | null; product_title: string; starts_at: Date; business_id: string; staff_name: string | null; buyer_language: string | null; product_type: string }>(
    `UPDATE orders SET reminder_sent_at = NOW()
      WHERE product_type = 'appointment' AND reminder_sent_at IS NULL AND status = ANY($1)
        AND starts_at > $2 AND starts_at <= $2::timestamptz + make_interval(hours => $3)
      RETURNING id, buyer_id, buyer_email, buyer_name, product_title, product_type, buyer_language, starts_at, business_id,
                (SELECT st.display_name FROM appointment_staff st WHERE st.id = staff_id) AS staff_name`,
    [BOOKED, now, REMINDER_HOURS_BEFORE],
  );
  if (!rows.length) return 0;
  const { rows: businesses } = await pool.query<{ id: string; business_name: string; business_contact_phone: string | null; public_contact_fields: string[] | null }>(
    'SELECT id, business_name, business_contact_phone, public_contact_fields FROM businesses WHERE id = ANY($1)',
    [[...new Set(rows.map((r) => r.business_id))]],
  );
  const byId = new Map(businesses.map((b) => [b.id, b]));
  for (const r of rows) {
    const biz = byId.get(r.business_id);
    const phoneShown = biz?.business_contact_phone && (biz.public_contact_fields ?? ['business_contact_phone']).includes('business_contact_phone');
    const when = new Date(r.starts_at).toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const title = `Reminder: ${r.product_title}`;
    // Who the visit is with, when the client chose or was given a person (Beauty audit F-003).
    const text = `Your booking at ${biz?.business_name ?? 'the business'}${r.staff_name ? ` with ${r.staff_name}` : ''} is on ${when} (Addis Ababa time).`;
    try {
      if (r.buyer_email) {
        const email = appointmentReminderEmail(emailLanguage(r.buyer_language) ?? 'en', {
          order: { ...r }, buyer: r.buyer_name, business: biz?.business_name ?? null, startsAt: new Date(r.starts_at), phone: phoneShown ? biz!.business_contact_phone : null,
        });
        await sendCustomEmail(r.buyer_email, email.subject, email.html);
      }
      if (r.buyer_id) {
        const { rows: [n] } = await pool.query(
          `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1,'order',$2,$3,'/orders',false) RETURNING *`,
          [r.buyer_id, title, text],
        );
        if (n) emitNotification(r.buyer_id, n as Record<string, unknown>);
        await telegramNotify(r.buyer_id, `<b>${escapeHtml(title)}</b>\n${escapeHtml(text)}`).catch(() => undefined);
      }
    } catch (err) {
      logger.warn({ err: (err as Error).message, orderId: r.id }, 'appointment reminder delivery failed');
    }
  }
  return rows.length;
}
