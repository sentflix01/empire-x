/**
 * lib/subscriptionPayments.ts — Prepaid ETB subscription payments through Chapa.
 *
 * Flow:
 *   1. `startCheckout` quotes the amount (lib/subscriptionBilling.ts), stores a
 *      'pending' subscription_payments row and returns Chapa's checkout URL.
 *   2. Chapa's webhook, its callback, or the owner's return page calls
 *      `confirmPayment(txRef)`. It always re-verifies with Chapa, then, under
 *      row locks, marks the payment paid exactly once, extends the business's
 *      period, assigns a receipt number and (optionally) publishes the draft
 *      the owner was trying to publish.
 *
 * A payment is never applied twice (row lock + status check), never applied
 * for less than its quoted amount, and what it buys is recomputed at
 * confirmation (settlePayment): payments that land out of order still extend
 * from the latest end date, and an old checkout never buys more than was paid.
 */
import crypto from 'crypto';
import pool from '../db/pool';
import logger from './logger';
import { getPrimaryFrontendUrl } from './frontendUrl';
import { planForTier, quote, settlePayment, QUOTE_ERROR_MESSAGES, type CurrentSubscription, type PaidTier, type Quote } from './subscriptionBilling';
import { apiBaseUrl, initializeCheckout, verifyTransaction } from './chapaClient';
import { canPublishBusinessSite } from './businessSubscriptionPolicy';
import { publishCheck } from './publishAcknowledgements';
import { findSamplePhotos, findSampleSiteImages } from './samplePhotos';
import { announceShowroomPublished, type PublishedShowroom } from './showroomAnnouncement';
import { isTierSold, PLAN_CLOSED_MESSAGE } from './subscriptionPlans';
import { hasFirstSellerPrice } from './firstSellerPrice';
import { withPlanLock } from './planLock';
import { invalidateSubCache } from '../middleware/tierLimit';
import { personProfileJoin } from './personProfile';

export class CheckoutError extends Error {
  constructor(public status: number, public code: string, message: string, public details: Record<string, unknown> = {}) {
    super(message);
  }
}

async function currentSubscription(businessId: string): Promise<CurrentSubscription | null> {
  const { rows } = await pool.query<CurrentSubscription>(
    'SELECT tier, status, current_period_end, stripe_subscription_id, billing_provider FROM business_subscriptions WHERE business_id = $1',
    [businessId],
  );
  return rows[0] ?? null;
}

export async function previewCheckout(businessId: string, tier: unknown, months: unknown): Promise<Quote> {
  const [current, firstSeller] = await Promise.all([currentSubscription(businessId), hasFirstSellerPrice(businessId)]);
  const result = quote(current, tier, months, new Date(), firstSeller);
  // Checked here, not in quote(): a Normal payment started before the plan
  // closed must still be applied when it is confirmed.
  if (!('error' in result) && !isTierSold(result.tier)) {
    throw new CheckoutError(400, 'plan_closed', PLAN_CLOSED_MESSAGE);
  }
  if ('error' in result) throw new CheckoutError(400, result.error, QUOTE_ERROR_MESSAGES[result.error]);
  return result;
}

export interface StartCheckoutInput {
  userId: string;
  businessId: string;
  tier: unknown;
  months: unknown;
  draftId?: string | null;
}

export async function startCheckout(input: StartCheckoutInput): Promise<{ checkoutUrl: string; txRef: string; quote: Quote }> {
  const q = await previewCheckout(input.businessId, input.tier, input.months);

  if (input.draftId) {
    const draft = await pool.query(
      `SELECT id FROM showrooms WHERE id = $1 AND owner_id = $2 AND business_id = $3 AND status = 'draft'
         AND (expires_at IS NULL OR expires_at > NOW())`,
      [input.draftId, input.userId, input.businessId],
    );
    if (!draft.rowCount) throw new CheckoutError(404, 'draft_not_found', 'That website draft was not found or has expired.');
  }

  const { rows: [owner] } = await pool.query<{ email: string | null; full_name: string | null; phone: string | null; business_name: string }>(
    `SELECT u.email, u.full_name, up.phone, b.business_name
       FROM businesses b JOIN users u ON u.id = b.owner_id
       ${personProfileJoin('u.id', 'up')}
      WHERE b.id = $1`,
    [input.businessId],
  );

  const txRef = `nbsub-${crypto.randomUUID()}`;
  await pool.query(
    `INSERT INTO subscription_payments (business_id, user_id, provider, provider_ref, kind, tier, months, amount, currency, draft_id, business_name)
     VALUES ($1, $2, 'chapa', $3, $4, $5, $6, $7, 'ETB', $8, $9)`,
    [input.businessId, input.userId, txRef, q.kind, q.tier, q.months, q.amount, input.draftId ?? null, owner?.business_name ?? null],
  );

  const frontend = getPrimaryFrontendUrl();
  const [firstName, ...rest] = String(owner?.full_name ?? '').trim().split(/\s+/);
  try {
    const { checkoutUrl } = await initializeCheckout({
      txRef,
      amount: q.amount,
      currency: 'ETB',
      email: owner?.email,
      firstName: firstName || null,
      lastName: rest.join(' ') || null,
      phone: owner?.phone,
      title: 'NodBusiness plan',
      description: `${planForTier(q.tier).label} plan ${q.months ? `${q.months} month${q.months === 1 ? '' : 's'}` : 'upgrade'}`,
      callbackUrl: `${apiBaseUrl()}/api/subscriptions/chapa/callback?tx_ref=${encodeURIComponent(txRef)}`,
      returnUrl: `${frontend}/business/subscription/return?tx_ref=${encodeURIComponent(txRef)}`,
    });
    // Kept so an owner who left Chapa's page can come back to it ("Continue payment").
    await pool.query('UPDATE subscription_payments SET checkout_url = $2 WHERE provider_ref = $1', [txRef, checkoutUrl]);
    return { checkoutUrl, txRef, quote: q };
  } catch (err) {
    await pool.query(
      `UPDATE subscription_payments SET status = 'failed', failure_reason = $2, updated_at = NOW() WHERE provider_ref = $1`,
      [txRef, String((err as Error).message).slice(0, 300)],
    );
    throw err;
  }
}

export type ConfirmOutcome = 'paid' | 'already_paid' | 'pending' | 'failed' | 'not_found';

interface PaymentRow {
  id: string;
  /** NULL once the business was deleted (migrate95); the receipt is kept. */
  business_id: string | null;
  user_id: string | null;
  kind: string;
  tier: PaidTier;
  months: number;
  amount: string;
  status: string;
  draft_id: string | null;
}

/** Re-verifies with Chapa and applies the payment once. Safe to call any number of times. */
export async function confirmPayment(txRef: string): Promise<{ outcome: ConfirmOutcome; businessId?: string }> {
  const { rows: [known] } = await pool.query<{ status: string; business_id: string | null }>(
    'SELECT status, business_id FROM subscription_payments WHERE provider_ref = $1',
    [txRef],
  );
  if (!known) return { outcome: 'not_found' };
  if (known.status === 'paid') return { outcome: 'already_paid', businessId: known.business_id ?? undefined };

  const verification = await verifyTransaction(txRef);
  if (!verification.paid) {
    if (['failed', 'cancelled'].includes(verification.status)) {
      await pool.query(
        `UPDATE subscription_payments SET status = 'failed', failure_reason = $2, updated_at = NOW()
          WHERE provider_ref = $1 AND status = 'pending'`,
        [txRef, `chapa:${verification.status}`],
      );
      return { outcome: 'failed', businessId: known.business_id ?? undefined };
    }
    return { outcome: 'pending', businessId: known.business_id ?? undefined };
  }

  const firstSeller = known.business_id ? await hasFirstSellerPrice(known.business_id) : false;
  const client = await pool.connect();
  let published: PublishedShowroom | null = null;
  let draftToPublish: { id: string; ownerId: string; businessId: string } | null = null;
  let payment: PaymentRow | undefined;
  try {
    await client.query('BEGIN');
    ({ rows: [payment] } = await client.query<PaymentRow>(
      'SELECT id, business_id, user_id, kind, tier, months, amount, status, draft_id FROM subscription_payments WHERE provider_ref = $1 FOR UPDATE',
      [txRef],
    ));
    if (!payment) { await client.query('ROLLBACK'); return { outcome: 'not_found' }; }
    if (payment.status === 'paid') { await client.query('COMMIT'); return { outcome: 'already_paid', businessId: payment.business_id ?? undefined }; }

    if (!payment.business_id) {
      // The owner deleted the business while this checkout was open, and the
      // money arrived afterwards. Keep a receipt and flag it for a refund;
      // there is no business to start a plan on.
      await client.query(
        `UPDATE subscription_payments
            SET status = 'paid', paid_at = NOW(), failure_reason = 'business_deleted: refund due',
                receipt_number = COALESCE(receipt_number, 'NB-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('subscription_receipt_seq')::text, 6, '0')),
                updated_at = NOW()
          WHERE id = $1`,
        [payment.id],
      );
      await client.query('COMMIT');
      logger.error({ txRef }, 'Subscription paid after its business was deleted: refund due');
      return { outcome: 'failed' };
    }

    const expected = Number(payment.amount);
    if (verification.currency !== 'ETB' || verification.amount === null || verification.amount + 0.005 < expected) {
      await client.query(
        `UPDATE subscription_payments SET status = 'failed', failure_reason = $2, updated_at = NOW() WHERE id = $1`,
        [payment.id, `amount_mismatch: got ${verification.amount} ${verification.currency}, expected ${expected} ETB`],
      );
      await client.query('COMMIT');
      logger.error({ txRef, got: verification.amount, currency: verification.currency, expected }, 'Chapa payment amount did not match the quote');
      return { outcome: 'failed', businessId: payment.business_id ?? undefined };
    }

    // The business row is the lock: a business's first payment has no subscription row to lock yet, so two paid
    // checkouts at once would both count from now and one month would be lost (QA 24 Dec 2026).
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [payment.business_id]);
    const { rows: [sub] } = await client.query<CurrentSubscription>(
      `SELECT tier, status, current_period_end, stripe_subscription_id, billing_provider FROM business_subscriptions
        WHERE business_id = $1 FOR UPDATE`,
      [payment.business_id],
    );
    const now = new Date();
    const settled = settlePayment(sub ?? null, { kind: payment.kind, tier: payment.tier, months: payment.months, amount: expected }, now, firstSeller);
    const { tier, periodStart, periodEnd } = settled;
    if (!settled.asOrdered) logger.warn({ txRef, tier, periodEnd }, 'The plan changed after this checkout was opened: the payment was added as time on the current plan');
    // A running card subscription keeps renewing itself, so the business stays a card customer.
    const cardRuns = !!sub?.stripe_subscription_id && sub.billing_provider !== 'chapa' && sub.status === 'active'
      && !!sub.current_period_end && new Date(sub.current_period_end).getTime() > now.getTime();

    await client.query(
      `INSERT INTO business_subscriptions
         (business_id, tier, status, currency, billing_provider, current_period_start, current_period_end, cancel_at_period_end)
       VALUES ($1, $2, 'active', 'ETB', 'chapa', $3, $4, FALSE)
       ON CONFLICT (business_id) DO UPDATE SET
         tier = EXCLUDED.tier, status = 'active', currency = 'ETB', paid_tier_before_free = NULL,
         billing_provider = CASE WHEN $5::boolean THEN business_subscriptions.billing_provider ELSE 'chapa' END,
         current_period_start = LEAST(COALESCE(business_subscriptions.current_period_start, EXCLUDED.current_period_start), EXCLUDED.current_period_start),
         current_period_end = GREATEST(COALESCE(business_subscriptions.current_period_end, EXCLUDED.current_period_end), EXCLUDED.current_period_end),
         cancel_at_period_end = FALSE, updated_at = NOW()`,
      [payment.business_id, tier, periodStart, periodEnd, cardRuns],
    );
    await client.query(
      `UPDATE subscription_payments
          SET status = 'paid', paid_at = NOW(), period_start = $2, period_end = $3, failure_reason = NULL,
              receipt_number = 'NB-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('subscription_receipt_seq')::text, 6, '0'),
              updated_at = NOW()
        WHERE id = $1`,
      [payment.id, periodStart, periodEnd],
    );
    if (payment.user_id) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'business', $2, $3, $4)`,
        [
          payment.user_id,
          'Payment received',
          `Your ${planForTier(tier).label} plan is active until ${periodEnd.toDateString()}. Your receipt is in Billing history.`,
          `/business/subscription?businessId=${payment.business_id}`,
        ],
      );
    }
    if (payment.draft_id && payment.user_id) {
      draftToPublish = { id: payment.draft_id, ownerId: payment.user_id, businessId: payment.business_id ?? undefined };
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  await invalidateSubCache(payment!.business_id).catch(() => undefined);

  // Publish the draft the owner was publishing when the plan was required.
  if (draftToPublish) {
    const draftRef = draftToPublish;
    try {
      await withPlanLock(draftRef.ownerId, async () => {
        const { rows: [draft] } = await pool.query<{ sections: unknown; cover_image: string | null; logo_url: string | null }>(
          `SELECT sections, cover_image, logo_url FROM showrooms WHERE id = $1 AND owner_id = $2 AND business_id = $3 AND status = 'draft'`,
          [draftRef.id, draftRef.ownerId, draftRef.businessId],
        );
        // The plan was the only thing checked before payment (ninth review, 11 Dec 2026): sample photos and the
        // "Before you publish" topics must pass too, or the draft stays a draft for the owner to finish and publish.
        const ready = !!draft && await canPublishBusinessSite(draftRef.businessId, draftRef.ownerId, draft.sections)
          && !findSamplePhotos(draft.sections).length && !findSampleSiteImages(draft).length
          && !(await publishCheck(pool, draftRef.businessId, draft.sections, draftRef.ownerId)).missing.length;
        if (ready) {
          const { rows: [site] } = await pool.query<PublishedShowroom>(
            `UPDATE showrooms SET status = 'published', expires_at = NULL, updated_at = NOW()
              WHERE id = $1 AND status = 'draft' RETURNING id, owner_id, slug, title, description, cover_image`,
            [draftRef.id],
          );
          published = site ?? null;
          if (published) void announceShowroomPublished(published);
        }
      });
    } catch (err) {
      logger.error({ err: (err as Error).message, txRef }, 'Paid, but publishing the saved draft failed');
    }
  }

  return { outcome: 'paid', businessId: payment!.business_id };
}

export interface PaymentHistoryRow {
  id: string;
  kind: string;
  tier: string;
  months: number;
  amount: string;
  currency: string;
  status: string;
  provider: string;
  receipt_number: string | null;
  /** Chapa's page for an unfinished payment (pending, under a day old). */
  checkout_url: string | null;
  period_start: string | null;
  period_end: string | null;
  paid_at: string | null;
  created_at: string;
}

export async function paymentHistory(businessId: string, limit = 50): Promise<PaymentHistoryRow[]> {
  const { rows } = await pool.query<PaymentHistoryRow>(
    `SELECT id, kind, tier, months, amount, currency, status, provider, receipt_number,
            CASE WHEN status = 'pending' AND created_at > NOW() - INTERVAL '1 day' THEN checkout_url END AS checkout_url,
            period_start, period_end, paid_at, created_at
       FROM subscription_payments
      WHERE business_id = $1 AND (status <> 'pending' OR created_at > NOW() - INTERVAL '1 day')
      ORDER BY created_at DESC
      LIMIT $2`,
    [businessId, Math.min(Math.max(limit, 1), 100)],
  );
  return rows;
}

/**
 * Paid receipts of businesses the user has deleted (business_id was set to
 * NULL, decision 2026-12-07). They no longer belong to any business's
 * history, so they are listed per payer.
 */
export async function deletedBusinessReceipts(userId: string, limit = 100): Promise<Array<PaymentHistoryRow & { business_name: string | null }>> {
  const { rows } = await pool.query<PaymentHistoryRow & { business_name: string | null }>(
    `SELECT id, kind, tier, months, amount, currency, status, provider, receipt_number, NULL AS checkout_url,
            period_start, period_end, paid_at, created_at, business_name
       FROM subscription_payments
      WHERE user_id = $1 AND business_id IS NULL AND status = 'paid'
      ORDER BY paid_at DESC NULLS LAST, created_at DESC
      LIMIT $2`,
    [userId, Math.min(Math.max(limit, 1), 100)],
  );
  return rows;
}

/** Pending checkouts older than a day were abandoned. */
/**
 * Before an overdue business is removed: re-check its recent unconfirmed
 * payments with Chapa. `paid` means a renewal just went through (the period
 * was extended); `pending` means one may still confirm, so removal waits.
 */
export async function settlePendingPayments(businessId: string): Promise<{ paid: boolean; pending: boolean }> {
  const { rows } = await pool.query<{ provider_ref: string }>(
    `SELECT provider_ref FROM subscription_payments
      WHERE business_id = $1 AND status = 'pending' AND created_at > NOW() - INTERVAL '3 days'
      ORDER BY created_at`,
    [businessId],
  );
  let paid = false;
  let pending = false;
  for (const { provider_ref: txRef } of rows) {
    const { outcome } = await confirmPayment(txRef);
    if (outcome === 'paid' || outcome === 'already_paid') paid = true;
    else if (outcome === 'pending') pending = true;
  }
  return { paid, pending };
}

/**
 * Checkouts left pending for over a day get one last check with Chapa (a
 * late payment still counts); the rest are marked expired. Runs on the
 * subscription-lifecycle schedule.
 */
export async function settleAbandonedCheckouts(limit = 50): Promise<{ paid: number; expired: number }> {
  const { rows } = await pool.query<{ provider_ref: string }>(
    `SELECT provider_ref FROM subscription_payments
      WHERE status = 'pending' AND created_at < NOW() - INTERVAL '1 day'
      ORDER BY created_at LIMIT $1`,
    [limit],
  );
  let paid = 0;
  let expired = 0;
  for (const { provider_ref: txRef } of rows) {
    try {
      const { outcome } = await confirmPayment(txRef);
      if (outcome === 'paid' || outcome === 'already_paid') { paid++; continue; }
      if (outcome !== 'pending') continue;
    } catch (err) {
      // Chapa unreachable: leave it pending and try again next run.
      logger.warn({ err: (err as Error).message, txRef }, 'Could not re-check an abandoned checkout');
      continue;
    }
    const { rowCount } = await pool.query(
      `UPDATE subscription_payments SET status = 'expired', updated_at = NOW() WHERE provider_ref = $1 AND status = 'pending'`,
      [txRef],
    );
    expired += rowCount ?? 0;
  }
  return { paid, expired };
}
