'use client';
/**
 * Admin → Enterprise (DECISIONS 2026-12-23): after a price is agreed with a
 * customer outside the app, an admin puts the business on Enterprise until the
 * last agreed day. Enterprise is Pro without the limit on products and
 * services. Every change goes to the audit log.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import '@/lib/english/admin';
import { Building2, Loader2, Search } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { formatDate } from '@/lib/etbBilling';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { confirmAction } from '@/lib/confirmAction';
import { endEnterprise, fetchEnterprise, setEnterprise, type EnterpriseBusiness } from '@/lib/api/enterprise';

const LEVEL: Record<string, string> = { freemium: 'Free', normal: 'Normal', premium: 'Premium', pro: 'Pro' };

function BusinessRow({ business, onChanged }: { business: EnterpriseBusiness; onChanged: () => void }) {
  const { t } = useTranslation();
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
      toast.error(String(apiErrorBody(err)?.error ?? t('admin.enterprise.failed')));
    } finally {
      setBusy(false);
    }
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run(() => setEnterprise(business.id, lastDay, note.trim()), t('admin.enterprise.saved'));
  };
  const end = async () => {
    if (!await confirmAction({ title: t('admin.enterprise.endTitle', { name: business.business_name }), description: t('admin.enterprise.endBody'), confirmLabel: t('admin.enterprise.endConfirm') })) return;
    void run(() => endEnterprise(business.id), t('admin.enterprise.ended'));
  };

  return (
    <li className="p-4 border-b border-border/20 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-sm font-medium break-words">{business.business_name}</p>
          <p className="text-xs text-muted-foreground break-words">{business.owner_email}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {running ? t('admin.enterprise.until', { date: formatDate(business.enterprise_until) }) : LEVEL[business.tier] ?? business.tier}
          </p>
        </div>
        {!open && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{running ? t('admin.enterprise.change') : t('admin.enterprise.put')}</Button>
            {running && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { void end(); }}>{t('admin.enterprise.end')}</Button>}
          </div>
        )}
      </div>
      {open && (
        <form className="mt-3 space-y-3" onSubmit={save}>
          <div>
            <label htmlFor={`ent-day-${business.id}`} className="text-xs font-medium">{t('admin.enterprise.lastDay')}</label>
            <Input id={`ent-day-${business.id}`} type="date" required value={lastDay} onChange={(e) => setLastDay(e.target.value)} className="mt-1 max-w-56" />
          </div>
          <div>
            <label htmlFor={`ent-note-${business.id}`} className="text-xs font-medium">{t('admin.enterprise.note')}</label>
            <Input id={`ent-note-${business.id}`} required maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>{busy && <Loader2 className="w-3 h-3 mr-1 animate-spin" aria-hidden />}{t('common.save')}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function EnterprisePanel() {
  const { t } = useTranslation();
  const [businesses, setBusinesses] = useState<EnterpriseBusiness[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try { setBusinesses(await fetchEnterprise(q)); }
    catch (err) { toast.error(String(apiErrorBody(err)?.error ?? t('admin.enterprise.loadFailed'))); }
    finally { setLoading(false); }
  }, [t]);

  // Search waits for a short pause in typing.
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(query.trim()); }, query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t('admin.enterprise.intro')}</p>
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="admin-enterprise-search" className="sr-only">{t('admin.enterprise.search')}</label>
        <Input id="admin-enterprise-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('admin.enterprise.searchHint')} className="pl-9" />
      </div>
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        {loading && businesses.length === 0 && <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label={t('admin.enterprise.loading')} /></div>}
        {!loading && businesses.length === 0 && (
          <div className="text-center py-10 px-4">
            <Building2 className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" aria-hidden />
            <p className="text-sm text-muted-foreground">{query.trim() ? t('admin.enterprise.noneFound') : t('admin.enterprise.none')}</p>
          </div>
        )}
        {businesses.length > 0 && (
          <ul aria-label={t('admin.enterprise.list')} aria-busy={loading}>
            {businesses.map((b) => <BusinessRow key={b.id} business={b} onChanged={() => load(query.trim())} />)}
          </ul>
        )}
      </div>
    </div>
  );
}
