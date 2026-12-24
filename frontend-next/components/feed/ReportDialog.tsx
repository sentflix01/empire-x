'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import '@/lib/english/report';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { REPORT_REASONS, report, type ReportTargetType } from '@/lib/socialApi';
import { apiErrorMessage } from '@/lib/apiErrorMessage';

/** Reasons the backend treats as child safety: the item is hidden at once and the team alerted. */
const CHILD_SAFETY_REASONS = ['child_safety', 'underage'];


/** What the person sees they are reporting (the title); defaults to targetType. */
export type ReportSubject = ReportTargetType | 'business' | 'site';

const TITLES: Record<ReportSubject, [string, string]> = {
  post: ['report.titlePost', 'Report post'],
  comment: ['report.titleComment', 'Report comment'],
  user: ['report.titleUser', 'Report person'],
  product: ['report.titleProduct', 'Report product'],
  business_review: ['report.titleReview', 'Report review'],
  showroom: ['report.titleSite', 'Report website'],
  story: ['report.titleStory', 'Report story'],
  business: ['report.titleBusiness', 'Report business'],
  site: ['report.titleSite', 'Report website'],
};

/**
 * Report a post, story, comment, person, product, business review or website with a
 * plain reason; the team reviews it. A website is its own target ("showroom",
 * DECISIONS 2026-12-18). A business profile is still reported through its
 * owner's account (targetType "user") with `subject` and `context` saying
 * which business, until the API accepts a business target (NB-059).
 */
export default function ReportDialog({ open, onOpenChange, targetType, targetId, subject, context }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTargetType;
  targetId: string;
  /** Kept for callers; the title now follows targetType so it can be translated. */
  what?: string;
  subject?: ReportSubject;
  /** Sent ahead of the reporter's details so moderators know what was reported (not shown in the form). */
  context?: string;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    try {
      await report(targetType, targetId, reason, [context, details.trim()].filter(Boolean).join('\n'));
      toast.success(t('report.thanks'));
      onOpenChange(false);
      setReason(''); setDetails('');
    } catch (err) {
      toast.error(apiErrorMessage(err, t('report.failed')));
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogTitle>{t(TITLES[subject ?? targetType][0], TITLES[subject ?? targetType][1])}</DialogTitle>
        <DialogDescription>{t('report.why')}</DialogDescription>
        {/* The rules a report is judged against (audit NB-117); opens in a new tab so the report is not lost. */}
        <p className="text-xs text-muted-foreground">
          <Link href="/community-guidelines" target="_blank" rel="noopener" className="text-primary underline hover:no-underline">
            {t('report.guidelinesLink', 'Read the Community Guidelines')}
          </Link>
        </p>
        <form onSubmit={submit} className="space-y-3">
          <fieldset className="space-y-1">
            <legend className="sr-only">{t('report.reason')}</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-secondary">
                <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="h-4 w-4 accent-destructive" />
                <span className="text-sm">{t(`report.reasons.${r.value}`, r.label)}</span>
              </label>
            ))}
          </fieldset>
          {CHILD_SAFETY_REASONS.includes(reason) && (
            <p role="note" className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-foreground">
              {t('report.childSafetyNote')}
            </p>
          )}
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={500} placeholder={t('report.detailsPlaceholder')}
            aria-label={t('report.details')} className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <button type="submit" disabled={!reason || busy}
            className="min-h-11 w-full rounded-full bg-destructive text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-50">
            {busy ? t('report.sending') : t('report.send')}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
