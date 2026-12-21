'use client';
/**
 * Admin → Websites (DECISIONS 2026-12-18): every business website, newest
 * first, searchable by name, address or owner email. An admin can take a site
 * down without waiting for a report (a scam, an impersonation, illegal
 * content) or restore one. A takedown hides the site everywhere; its address
 * shows "This website is unavailable". The site is kept as evidence, and the
 * owner is told why and can appeal. Every takedown and restore needs a reason,
 * which the owner receives, and is written to the audit log by the backend.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { ExternalLink, Globe, Loader2, RefreshCw, Search } from 'lucide-react';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { fetchAdminSites, restoreSite, takeDownSite, type AdminSite, type AdminSiteFilter } from '@/lib/api/moderation';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';

const FILTERS: Array<{ value: AdminSiteFilter; label: string }> = [
  { value: 'all', label: 'All' }, { value: 'published', label: 'Live' }, { value: 'taken_down', label: 'Taken down' },
];
const STATUS_TEXT: Record<string, string> = { published: 'live', draft: 'draft', archived: 'unpublished' };

function SiteRow({ site, onChanged }: { site: AdminSite; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const down = Boolean(site.removed_at);
  const reasonId = `site-reason-${site.id}`;

  const submit = async () => {
    const text = reason.trim();
    if (!text) { toast.error('Write the reason first; the owner is told why.'); return; }
    if (!down && !(await confirmAction({ title: tx('confirmDialog.takeNamedSiteDown.title', 'Take “{{name}}” down?', { name: site.title }), description: tx('confirmDialog.takeSiteDown.body', 'Visitors see “This website is unavailable” until it is restored.'), confirmLabel: tx('confirmDialog.takeSiteDown.action', 'Take down'), destructive: true }))) return;
    setBusy(true);
    try {
      if (down) {
        const { status } = await restoreSite(site.id, text);
        toast.success(status === 'published' ? 'Website restored and live again' : 'Website restored');
      } else {
        await takeDownSite(site.id, text);
        toast.success('Website taken down');
      }
      setOpen(false); setReason('');
      onChanged();
    } catch (err) {
      toast.error(String(apiErrorBody(err)?.error ?? 'Action failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="p-4 border-b border-border/20 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{site.title}</p>
          <p className="text-[11px] text-muted-foreground">
            {site.owner_name || site.owner_email || 'Unknown owner'} · {site.category}
            {' · '}{formatDistanceToNow(new Date(site.created_at), { addSuffix: true })} · {site.view_count.toLocaleString()} views
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {down
              ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">taken down</span>
              : <span className="text-[11px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{STATUS_TEXT[site.status] ?? site.status}</span>}
            {site.open_reports > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                {site.open_reports} open report{site.open_reports === 1 ? '' : 's'}
              </span>
            )}
            {site.slug && (
              <Link href={`/showroom/${encodeURIComponent(site.slug)}`} target="_blank" className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                /showroom/{site.slug} <ExternalLink className="w-3 h-3" aria-hidden />
              </Link>
            )}
          </div>
          {down && site.removal_reason && <p className="text-xs text-muted-foreground mt-1">Reason: {site.removal_reason}</p>}
        </div>
        {!open && (
          <Button size="sm" variant={down ? 'outline' : 'destructive'} className="h-8 text-xs rounded-full shrink-0" onClick={() => setOpen(true)}>
            {down ? 'Restore' : 'Take down'}
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-3">
          <label htmlFor={reasonId} className="text-xs font-medium">
            {down ? 'Why are you restoring it? The owner is told.' : 'Why are you taking it down? The owner is told and can appeal.'}
          </label>
          <Textarea id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={1000} className="mt-1 text-sm"
            // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the field the user just opened (audit NB-070)
            autoFocus />
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant={down ? 'default' : 'destructive'} className="h-8 text-xs rounded-full" disabled={busy} onClick={submit}>
              {busy && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}{down ? 'Restore website' : 'Take down website'}
            </Button>
            <Button size="sm" variant="ghost" className="h-8 text-xs rounded-full" disabled={busy} onClick={() => { setOpen(false); setReason(''); }}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function WebsitesPanel() {
  const [sites, setSites] = useState<AdminSite[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AdminSiteFilter>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (q: string, f: AdminSiteFilter) => {
    setLoading(true);
    try { setSites(await fetchAdminSites(q, f)); }
    catch (err) { toast.error(String(apiErrorBody(err)?.error ?? 'Could not load websites')); }
    finally { setLoading(false); }
  }, []);

  // Search waits for a short pause in typing.
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(query.trim(), filter); }, query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [query, filter, load]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="admin-site-search" className="sr-only">Search websites</label>
          <Input id="admin-site-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, address or owner email" className="pl-9 rounded-full" />
        </div>
        <div className="flex gap-1" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <Button key={f.value} size="sm" variant={filter === f.value ? 'default' : 'outline'} className="h-8 text-xs rounded-full"
              aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-full" onClick={() => load(query.trim(), filter)} aria-label="Reload websites" title="Reload websites">
          <RefreshCw className="w-3.5 h-3.5" aria-hidden />
        </Button>
      </div>
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        {loading && sites.length === 0 && <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label="Loading" /></div>}
        {!loading && sites.length === 0 && (
          <div className="text-center py-10">
            <Globe className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" aria-hidden />
            <p className="text-sm text-muted-foreground">No websites found</p>
          </div>
        )}
        {sites.length > 0 && (
          <ul aria-label="Websites" aria-busy={loading}>
            {sites.map((s) => <SiteRow key={s.id} site={s} onChanged={() => load(query.trim(), filter)} />)}
          </ul>
        )}
      </div>
    </div>
  );
}
