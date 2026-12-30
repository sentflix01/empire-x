'use client';
/**
 * QuoteRequestSection — the "Request a quote" website section (Professional
 * Services audit F-002; flag quote_requests). Builder A.
 */
import React from 'react';
import { FileText } from 'lucide-react';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import QuoteRequestForm from './QuoteRequestForm';
import { useTranslation } from 'react-i18next';

interface Props { showroomId: string | null; businessType?: string | null; title?: string; description?: string; services?: string[]; lots?: string[]; themeColor: string; preview?: boolean; sectionIndex: number }

export default function QuoteRequestSection({ showroomId, businessType, title, description, services, lots, themeColor, preview = false, sectionIndex }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('quote-requests', true);
  if (!on) return null;
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="font-display text-lg font-bold mb-2 flex items-center gap-2"><FileText className="w-5 h-5" aria-hidden="true" style={{ color: themeColor }} />{title || t('site.quoteForm.title')}</h2>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <QuoteRequestForm showroomId={showroomId} businessType={businessType} services={services} lots={lots} themeColor={themeColor} preview={preview} idPrefix={`quote-${sectionIndex}`} />
    </div>
  );
}
