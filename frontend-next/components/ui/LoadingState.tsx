'use client';
/**
 * LoadingState — a page or section is waiting for its data (audit NB-341).
 * One look and one announcement ("Loading") for every screen. Where the shape
 * of the content is known, prefer PageSkeleton: nothing jumps when it arrives.
 */
import React from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function LoadingState({ label, className = 'py-16' }: { label?: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={label ?? t('common.loadingPage')} className={`flex justify-center ${className}`}>
      <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
    </div>
  );
}
