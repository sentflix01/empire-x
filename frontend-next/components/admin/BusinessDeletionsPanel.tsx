'use client';
/**
 * Admin → Deletions: the queue of owners' requests to delete an active
 * business (decision 2026-12-08). The team reads the reason, the customer
 * activity at the time of the request and now, and the announcement that is
 * sent to customers on approval; then approves (starts the closing period) or
 * rejects with a note the owner reads.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import client from '@/lib/api/client';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type Status = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
type Activity = Record<string, number>;

export interface DeletionRequestRow {
  id: string;
  business_id: string | null;
  business_name: string;
  owner_email: string;
  owner_name: string | null;
  reason: string;
  details: string;
  announcement_title: string;
  announcement_message: string;
  activity: Activity;
  activity_now?: Activity;
  status: Status;
  review_note: string | null;
  closes_at: string | null;
  customers_notified: number | null;
  created_at: string;
}

const STATUSES: Status[] = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];
const REASONS: Record<string, string> = {
  closing: 'Closing the business', duplicate: 'Created twice by mistake', rebranding: 'New name or brand',
  moving: 'Moving to another business', other: 'Other',
};
const ACTIVITY_LABELS: Record<string, string> = {
  orders: 'Orders', open_orders: 'Unfinished orders', reviews: 'Reviews', listings: 'Listings', paid_plan: 'Paid plan',
  customer_messages: 'Customer messages', newsletter_signups: 'Newsletter', waiting_list: 'Waiting list', wishlist_saves: 'Wishlist saves',
  partnerships: 'Partnerships', integrations: 'API keys / webhooks',
};

function ActivityList({ activity }: { activity: Activity }) {
  const shown = Object.entries(activity).filter(([, n]) => n > 0);
  if (!shown.length) return <span className="text-muted-foreground">none</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map(([key, n]) => (
        <span key={key} className={`rounded-full px-2 py-0.5 ${key === 'open_orders' ? 'bg-destructive/15 text-destructive' : 'bg-muted'}`}>
          {ACTIVITY_LABELS[key] ?? key}: {n}
        </span>
      ))}
    </span>
  );
}

function RequestCard({ row, onDone }: { row: DeletionRequestRow; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const openOrders = row.activity_now?.open_orders ?? 0;

  const act = async (action: 'approve' | 'reject') => {
    if (action === 'reject' && !note.trim()) { toast.error('Write a note telling the owner why.'); return; }
    setBusy(action);
    try {
      await client.post(`/api/admin/business-deletions/${row.id}/${action}`, { note: note.trim() || undefined });
      toast.success(action === 'approve' ? `${row.business_name}: closing period started` : `${row.business_name}: request rejected`);
      onDone();
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Action failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <article className="bg-card rounded-2xl border border-border/50 p-4 text-xs space-y-2" aria-label={row.business_name}>
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{row.business_name}</h3>
        <span className="text-muted-foreground">{row.owner_name ?? '—'} · {row.owner_email}</span>
        <span className="text-muted-foreground ms-auto">{formatDistanceToNow(new Date(row.created_at), { addSuffix: true })}</span>
      </div>
      <p><span className="font-medium">Reason:</span> {REASONS[row.reason] ?? row.reason}</p>
      <p className="whitespace-pre-wrap text-muted-foreground">{row.details}</p>
      <div className="flex flex-wrap gap-2 items-center"><span className="font-medium">Activity at request:</span> <ActivityList activity={row.activity} /></div>
      {row.activity_now && (
        <div className="flex flex-wrap gap-2 items-center"><span className="font-medium">Activity now:</span> <ActivityList activity={row.activity_now} /></div>
      )}
      <div className="rounded-lg bg-muted/40 p-3">
        <p className="font-medium">Announcement to customers: {row.announcement_title}</p>
        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{row.announcement_message}</p>
      </div>
      {row.status !== 'pending' && (
        <p className="text-muted-foreground">
          {row.status}
          {row.closes_at ? ` · closes ${new Date(row.closes_at).toLocaleDateString()}` : ''}
          {row.customers_notified != null ? ` · ${row.customers_notified} customer(s) notified` : ''}
          {row.review_note ? ` · note: ${row.review_note}` : ''}
        </p>
      )}
      {row.status === 'pending' && (
        <div className="space-y-2 pt-1">
          {openOrders > 0 && (
            <p className="text-destructive">{openOrders} unfinished order(s): approval is refused until they are completed or cancelled.</p>
          )}
          <label className="block">
            <span className="font-medium">Note to the owner (required to reject)</span>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} className="mt-1" />
          </label>
          <div className="flex gap-2">
            <Button type="button" size="sm" className="rounded-full" disabled={!!busy || openOrders > 0} onClick={() => void act('approve')}>
              {busy === 'approve' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
              Approve and notify customers
            </Button>
            <Button type="button" size="sm" variant="outline" className="rounded-full" disabled={!!busy} onClick={() => void act('reject')}>
              {busy === 'reject' ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              Reject
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function BusinessDeletionsPanel() {
  const [status, setStatus] = useState<Status>('pending');
  const [rows, setRows] = useState<DeletionRequestRow[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const { data } = await client.get<DeletionRequestRow[]>('/api/admin/business-deletions', { params: { status } });
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setError(true);
      setRows([]);
    }
  }, [status]);

  useEffect(() => { setRows(null); void load(); }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium border ${status === s ? 'bg-foreground text-background border-foreground' : 'border-border/50 text-muted-foreground'}`}
          >
            {s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
        <button type="button" onClick={() => void load()} className="ms-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <RefreshCw className="w-3 h-3" aria-hidden="true" /> Refresh
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">Could not load deletion requests.</p>}
      {rows === null && <p className="text-xs text-muted-foreground">Loading…</p>}
      {rows?.length === 0 && !error && <p className="text-xs text-muted-foreground">No {status} requests.</p>}
      {rows?.map((row) => <RequestCard key={row.id} row={row} onDone={() => void load()} />)}
    </div>
  );
}
