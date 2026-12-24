'use client';
/**
 * What deleting the account does, for this account: what stops it, what goes,
 * what stays, and customers' unused gift cards (DECISIONS 2026-12-23, part 4).
 * Shown in the deletion window and on the under-18 screen.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchDeletionSummary, type AccountDeletionSummary } from '@/lib/api/accountDeletion';

export interface DeletionCheck { summary: AccountDeletionSummary | null; failed: boolean; retry: () => void }

/** Loads the summary each time `active` turns on, so an order finished a minute ago counts. */
export function useDeletionSummary(active: boolean): DeletionCheck {
  const [summary, setSummary] = useState<AccountDeletionSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    let current = true;
    setSummary(null);
    setFailed(false);
    fetchDeletionSummary().then((s) => { if (current) setSummary(s); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [active, attempt]);
  return { summary, failed, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-xl border border-destructive/40 bg-destructive-subtle p-3 text-foreground">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      <div className="space-y-1"><p className="font-semibold">{title}</p>{children}</div>
    </div>
  );
}

const link = 'font-medium text-primary underline';

export default function DeletionSummary({ check }: { check: DeletionCheck }) {
  const { t } = useTranslation();
  const { summary: s, failed, retry } = check;
  const gifts = s?.unused_gift_cards;
  const shop = Boolean(s && (s.businesses || s.websites || s.listings));
  const counts = { businesses: s?.businesses, websites: s?.websites, listings: s?.listings };

  return (
    <div className="space-y-3 text-sm text-muted-foreground" data-testid="deletion-summary">
      <div role="status" className="space-y-3 empty:hidden">
        {!s && !failed && <p>{t('accountDeletion.checking', 'Checking your account…')}</p>}
        {failed && (
          <p>
            {t('accountDeletion.checkFailed', 'We could not check your account for open orders or unused gift cards. If you sold gift cards, make sure customers have used them or got their money back.')}{' '}
            <button type="button" onClick={retry} className={link}>{t('accountDeletion.tryAgain', 'Try again')}</button>
          </p>
        )}
        {s?.block && (
          <Notice title={t('accountDeletion.blockedTitle', 'You cannot delete your account yet')}>
            {s.block.code === 'OPEN_ORDERS'
              ? <p>{t('accountDeletion.blockedOrders', 'Finish or cancel your open orders first.')}{' '}
                <Link href="/orders" className={link}>{t('accountDeletion.seeOrders', 'See my orders')}</Link></p>
              : <p>{t('accountDeletion.blockedWallet', 'Withdraw your wallet balance first.')}</p>}
          </Notice>
        )}
        {gifts && gifts.cards > 0 && (
          <Notice title={t('accountDeletion.giftTitle', 'Customers still have unused gift cards')}>
            <p>
              {t('accountDeletion.giftCards', { defaultValue: 'Cards and packages: {{cards}}.', cards: gifts.cards })}
              {gifts.amounts.length > 0 && ` ${t('accountDeletion.giftAmount', { defaultValue: 'Money left on them: {{amounts}}.', amounts: gifts.amounts.map((a) => `${a.total.toLocaleString('en-US')} ${a.currency}`).join(', ') })}`}
              {gifts.visits > 0 && ` ${t('accountDeletion.giftVisits', { defaultValue: 'Visits left on them: {{visits}}.', visits: gifts.visits })}`}
            </p>
            <p>{t('accountDeletion.giftBody', 'They paid you for these and cannot use them after you delete your account. Honour or refund them first. We keep a record of each card as proof for the customer.')}</p>
          </Notice>
        )}
      </div>
      <ul className="list-disc space-y-1.5 pl-5 text-left">
        <li>{t('accountDeletion.personal', 'Your profile, posts, messages, follows and other personal data are deleted.')}</li>
        {s && shop && (
          <li>{s.shop_erased
            ? t('accountDeletion.shopErased', { defaultValue: 'Your shop is deleted too. Businesses: {{businesses}}. Websites: {{websites}}. Products and services: {{listings}}. Bank details and connections go with it.', ...counts })
            : t('accountDeletion.shopHidden', { defaultValue: 'Your shop is hidden from everyone. Businesses: {{businesses}}. Websites: {{websites}}. Products and services: {{listings}}. Bank details and connections are deleted.', ...counts })}</li>
        )}
        {s?.shop_erased && <li>{t('accountDeletion.photos', 'Photos you uploaded are deleted, unless someone else uses them.')}</li>}
        <li>{shop
          ? t('accountDeletion.ordersShop', 'Orders and payment records are kept for accounting, without your name or contact details. Your buyers still see the name of your business on their orders.')
          : t('accountDeletion.orders', 'Orders and payment records are kept for accounting, without your name or contact details.')}</li>
        {Boolean(s?.memberships) && <li>{t('accountDeletion.memberships', { defaultValue: 'Your paid memberships at businesses end now: {{memberships}}. There is no automatic refund; ask the business first.', memberships: s?.memberships })}</li>}
        {Boolean(s?.loyalty_cards) && <li>{t('accountDeletion.loyaltyCards', { defaultValue: 'Your loyalty cards and their stamps are lost: {{cards}}.', cards: s?.loyalty_cards })}</li>}
        {s?.plan_running && (
          <li>{t('accountDeletion.plan', 'Your paid plan ends now. There is no automatic refund.')}{' '}
            <Link href="/service-agreement?tab=refunds" className={link}>{t('accountDeletion.refundPolicy', 'Read the Refund Policy')}</Link></li>
        )}
      </ul>
    </div>
  );
}
