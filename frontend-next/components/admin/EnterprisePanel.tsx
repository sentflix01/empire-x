'use client';
/**
 * Admin → Enterprise (DECISIONS 2026-12-23): after a price is agreed with a
 * customer outside the app, an admin puts the business on Enterprise until the
 * last agreed day. Enterprise is Pro without the limit on products and
 * services. Every change goes to the audit log.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Building2, Loader2, Search } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { formatDate } from '@/lib/etbBilling';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { endEnterprise, fetchEnterprise, setEnterprise, type EnterpriseBusiness } from '@/lib/api/enterprise';

const LEVEL: Record<string, string> = { freemium: 'Free', normal: 'Normal', premium: 'Premium', pro: 'Pro' };

function BusinessRow({ business, onChanged }: { business: EnterpriseBusiness; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [lastDay, setLastDay] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const running = Boolean(business.enterprise_until);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      setOpen(false); setNote(''); setLastDay('');
      onChanged();
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Action failed'));
    } finally {
      setBusy(false);
    }
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run(() => setEnterprise(business.id, lastDay, note.trim()), 'Enterprise agreement saved');
  };
  const end = () => {
    if (!window.confirm(`End the Enterprise agreement of "${business.business_name}" now? It keeps Pro until the agreed day.`)) return;
    void run(() => endEnterprise(business.id), 'Enterprise agreement ended');
  };

  return (
    <li className="p-4 border-b border-border/20 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-sm font-medium break-words">{business.business_name}</p>
          <p className="text-xs text-muted-foreground break-words">{business.owner_email}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {running ? `Enterprise until ${formatDate(business.enterprise_until)}` : LEVEL[business.tier] ?? business.tier}
          </p>
        </div>
        {!open && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{running ? 'Change' : 'Put on Enterprise'}</Button>
            {running && <Button size="sm" variant="ghost" disabled={busy} onClick={end}>End</Button>}
          </div>
        )}
      </div>
      {open && (
        <form className="mt-3 space-y-3" onSubmit={save}>
          <div>
            <label htmlFor={`ent-day-${business.id}`} className="text-xs font-medium">Last day of the agreement</label>
            <Input id={`ent-day-${business.id}`} type="date" required value={lastDay} onChange={(e) => setLastDay(e.target.value)} className="mt-1 max-w-56" />
          </div>
          <div>
            <label htmlFor={`ent-note-${business.id}`} className="text-xs font-medium">What was agreed (contract or payment reference)</label>
            <Input id={`ent-note-${business.id}`} required maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>{busy && <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden />}Save</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function EnterprisePanel() {
  const [businesses, setBusinesses] = useState<EnterpriseBusiness[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try { setBusinesses(await fetchEnterprise(q)); }
    catch (err) { toast.error(String(apiErrorBody(err)?.error ?? 'Could not load businesses')); }
    finally { setLoading(false); }
  }, []);

  // Search waits for a short pause in typing.
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(query.trim()); }, query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Enterprise is Pro with no limit on products and services. Agree the price with the customer first, then set the last day here.</p>
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="admin-enterprise-search" className="sr-only">Search businesses</label>
        <Input id="admin-enterprise-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by business name or owner email" className="pl-9" />
      </div>
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        {loading && businesses.length === 0 && <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label="Loading" /></div>}
        {!loading && businesses.length === 0 && (
          <div className="text-center py-10 px-4">
            <Building2 className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" aria-hidden />
            <p className="text-sm text-muted-foreground">{query.trim() ? 'No business found' : 'No Enterprise agreements yet. Search for a business to add one.'}</p>
          </div>
        )}
        {businesses.length > 0 && (
          <ul aria-label="Businesses" aria-busy={loading}>
            {businesses.map((b) => <BusinessRow key={b.id} business={b} onChanged={() => load(query.trim())} />)}
          </ul>
        )}
      </div>
    </div>
  );
}
