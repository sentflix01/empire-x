'use client';
/**
 * Admin → Deletions: totals of what deleted accounts still have (DECISIONS
 * 2026-12-23). It only counts; the clean-up needs the owner's approval first.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import client from '@/lib/api/client';

type Totals = Record<string, number>;
export interface DeletedAccountsCount { deleted_accounts: number; old: Totals; waiting: Totals }

const OLD: Array<[string, string]> = [
  ['accounts', 'Old accounts'],
  ['accounts_with_business', 'Old accounts that had a business'],
  ['stripe_plans', 'Stripe plans not marked cancelled'],
  ['businesses', 'Business pages'],
  ['websites', 'Websites'],
  ['websites_in_case', 'Websites kept by an open case'],
  ['products', 'Products'],
  ['products_in_case', 'Products kept by an open case'],
  ['products_emptied', 'Products to empty, not delete (ordered or reviewed)'],
  ['other_listings', 'Rooms, tours, classes and services'],
  ['payment_accounts', 'Bank and payment details'],
  ['api_keys_webhooks', 'API keys and webhooks'],
  ['outside_connections', 'Outside data connections and records'],
  ['newsletter_emails', 'Newsletter email addresses'],
  ['files', 'Uploaded files on record'],
];
const WAITING: Array<[string, string]> = [
  ['shops', 'Shops waiting for a case to end'],
  ['files', 'Files still to delete'],
  ['stripe_plans', 'Stripe plans still to cancel'],
];

function List({ rows, totals }: { rows: Array<[string, string]>; totals: Totals }) {
  return (
    <dl className="divide-y divide-border/50 text-sm">
      {rows.map(([key, label]) => (
        <div key={key} className="flex items-baseline justify-between gap-4 py-1.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={`tabular-nums font-semibold ${key === 'stripe_plans' && totals[key] > 0 ? 'text-destructive' : ''}`}>
            {(totals[key] ?? 0).toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function DeletedAccountsPanel() {
  const [data, setData] = useState<DeletedAccountsCount | null>(null);
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');

  const load = useCallback(async () => {
    setState('loading');
    try {
      setData((await client.get<DeletedAccountsCount>('/api/admin/deleted-accounts')).data);
      setState('ready');
    } catch {
      setData(null);
      setState('error');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <section aria-labelledby="deleted-accounts-title" className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="deleted-accounts-title" className="text-sm font-semibold">Data left from deleted accounts</h2>
          <p className="text-xs text-muted-foreground">Totals only. Nothing here changes or deletes data.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={state === 'loading'} aria-label="Refresh the totals"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50">
          <RefreshCw className="w-3 h-3" aria-hidden="true" /> Refresh
        </button>
      </div>
      {state === 'loading' && !data && <p role="status" className="text-xs text-muted-foreground">Counting…</p>}
      {state === 'error' && <p role="alert" className="text-xs text-destructive">Could not count. Try Refresh.</p>}
      {data && (
        <>
          <p className="text-sm">Deleted accounts in total: <strong className="tabular-nums">{data.deleted_accounts.toLocaleString()}</strong></p>
          <h3 className="text-xs font-semibold">Deleted before shops were erased too (&quot;old accounts&quot;)</h3>
          <List rows={OLD} totals={data.old} />
          <h3 className="text-xs font-semibold">Newer deletions: still to finish by the automatic job</h3>
          <List rows={WAITING} totals={data.waiting} />
        </>
      )}
    </section>
  );
}
