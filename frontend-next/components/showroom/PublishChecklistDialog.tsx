'use client';
/**
 * "Before you publish" (owner decision 29 Nov 2026). When publishing returns
 * 409 acknowledgement_required, the owner sees the legal and sensitive topics
 * their website touches, each linked to its guide page, and confirms each one.
 * Confirming records the acknowledgements; the caller then publishes again.
 * Risky wording found on the site is listed as a reminder; it never blocks.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ExternalLink, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import client from '@/lib/api/client';
import { topicById, type RiskyHit, type TopicId } from '@/lib/contentRules';
import { GUIDE_STATUS, guideHref } from '@/lib/sellerGuide';

export interface ChecklistTopic { id: TopicId; title?: string; summary?: string; acknowledged?: boolean }

interface Props {
  open: boolean;
  businessId: string;
  topics: ChecklistTopic[];
  phrases: RiskyHit[];
  onOpenChange: (open: boolean) => void;
  /** Called after the acknowledgements are saved: publish again. */
  onConfirmed: () => void;
}

export default function PublishChecklistDialog({ open, businessId, topics, phrases, onOpenChange, onConfirmed }: Props) {
  const { t: tr } = useTranslation();
  const toConfirm = topics.filter((t) => !t.acknowledged);
  const done = topics.filter((t) => t.acknowledged);
  const [checked, setChecked] = useState<Set<TopicId>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) setChecked(new Set()); }, [open]);

  const all = toConfirm.length > 0 && toConfirm.every((t) => checked.has(t.id));
  const toggle = (id: TopicId) => setChecked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const confirm = async () => {
    if (!all) return;
    setBusy(true);
    try {
      await client.post(`/api/businesses/${businessId}/acknowledgements`, { topics: toConfirm.map((t) => t.id) });
      onConfirmed();
    } catch (err) {
      toast.error((err as { message?: string } | null)?.message || tr('studio.checklist.saveFailed'));
    } finally { setBusy(false); }
  };

  const uniquePhrases = phrases.filter((p, i) => phrases.findIndex((q) => q.phrase.toLowerCase() === p.phrase.toLowerCase()) === i).slice(0, 8);

  return (
    <Dialog open={open} onOpenChange={(next: boolean) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto" data-testid="publish-checklist">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            {tr('studio.checklist.title')}
          </DialogTitle>
          <DialogDescription>
            {tr('studio.checklist.intro')}
          </DialogDescription>
        </DialogHeader>

        {uniquePhrases.length > 0 && (
          <div role="note" data-testid="publish-checklist-phrases" className="rounded-lg border border-warning/30 bg-warning-subtle p-3 text-sm text-warning-subtle-foreground">
            <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4" aria-hidden="true" /> {tr('studio.checklist.wording')}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {uniquePhrases.map((p) => (
                <li key={p.phrase}>“{p.phrase}”: {p.reason} <Link href={guideHref(p.topic)} target="_blank" className="underline">{tr('studio.checklist.readWhy')}</Link></li>
              ))}
            </ul>
          </div>
        )}

        <ul className="space-y-2" aria-label={tr('studio.checklist.topics')}>
          {toConfirm.map((t) => {
            const topic = topicById(t.id);
            const id = `ack-${t.id}`;
            return (
              <li key={t.id} className="rounded-lg border border-border p-3">
                <div className="flex items-start gap-3">
                  <input id={id} type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={checked.has(t.id)} onChange={() => toggle(t.id)} disabled={busy} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={id} className="block cursor-pointer font-medium text-foreground">{topic?.title ?? t.title ?? t.id}</label>
                    <p className="text-sm text-muted-foreground">{topic?.summary ?? t.summary}</p>
                    <Link href={guideHref(t.id)} target="_blank" className="mt-1 inline-flex items-center gap-1 text-sm text-primary underline">
                      {tr('studio.checklist.readGuide')} <ExternalLink className="h-3 w-3" aria-hidden="true" /><span className="sr-only">{tr('studio.checklist.newTab')}</span>
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {done.length > 0 && (
          <p className="text-xs text-muted-foreground">{tr('studio.checklist.alreadyConfirmed', { topics: done.map((t) => topicById(t.id)?.title ?? t.id).join(', ') })}</p>
        )}
        <p className="text-xs text-muted-foreground">
          <Trans i18nKey="studio.checklist.guideStatus" values={{ status: GUIDE_STATUS }} components={{
            a: <Link href="/service-agreement" target="_blank" className="underline" />,
            g: <Link href="/guide" target="_blank" className="underline" />,
          }} />
        </p>

        <DialogFooter>
          <button type="button" className="whitespace-nowrap rounded-full border border-border px-4 py-2 text-sm" onClick={() => onOpenChange(false)} disabled={busy}>{tr('studio.publishDlg.notNow')}</button>
          <button type="button" data-testid="publish-checklist-confirm" className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50" onClick={confirm} disabled={!all || busy}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />}
            {tr('studio.checklist.accept')}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
