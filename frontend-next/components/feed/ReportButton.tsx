'use client';
/**
 * A "Report" button that opens ReportDialog (NB-059): products, business
 * reviews, people, business profiles and websites (stories: views/Stories.tsx). Only signed-in people who do not
 * own the item see it; reports need an account (the API requires sign-in).
 */
import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/report';
import { useAuth } from '@/lib/AuthContext';
import ReportDialog, { type ReportSubject } from '@/components/feed/ReportDialog';
import type { ReportTargetType } from '@/lib/socialApi';
import { cn } from '@/lib/utils';

const LABELS: Partial<Record<ReportSubject, [string, string]>> = {
  product: ['report.buttonProduct', 'Report this product'],
  business_review: ['report.buttonReview', 'Report this review'],
  business: ['report.buttonBusiness', 'Report this business'],
  site: ['report.buttonSite', 'Report this website'],
  showroom: ['report.buttonSite', 'Report this website'],
  user: ['report.buttonUser', 'Report this person'],
};

export default function ReportButton({
  targetType, targetId, ownerId, subject, context, iconOnly = false, className,
}: {
  targetType: ReportTargetType;
  targetId: string | null | undefined;
  /** The owner of the item: they get no Report button on their own things. */
  ownerId?: string | null;
  subject?: ReportSubject;
  context?: string;
  /** A small flag icon (with an accessible name) instead of icon + text. */
  iconOnly?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user || !targetId || (ownerId && String(ownerId) === String(user.id))) return null;
  const [key, fallback] = LABELS[subject ?? targetType] ?? ['report.button', 'Report'];
  const label = t(key, fallback);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        data-testid="report-button"
        className={cn(
          'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-destructive',
          iconOnly ? 'h-11 w-11' : 'px-3',
          className,
        )}
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        {!iconOnly && <span>{label}</span>}
      </button>
      {open && (
        <ReportDialog open={open} onOpenChange={setOpen} targetType={targetType} targetId={targetId} subject={subject} context={context} />
      )}
    </>
  );
}
