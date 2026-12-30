'use client';
/**
 * ScheduleRowButton — the button on a row of the "Events & schedule" section
 * (Education audit F-002; flag class_enrolment). Builder A.
 *
 * On an Education site, a row that does not sell a ticket product opens the
 * EnrolSheet: the course and date, who the place is for, and contact
 * details; a free row is a sign-up. Elsewhere, or with the flag off, it keeps
 * the older "Book" that opens the order request.
 */
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import EnrolSheet from './EnrolSheet';
import { useTranslation } from 'react-i18next';

export interface ScheduleRow { title?: string; date?: string; price?: string; seats?: string; product_id?: string }

interface Props {
  row: ScheduleRow;
  category?: string | null;
  showroomId: string | null;
  businessName?: string | null;
  themeColor: string;
  preview?: boolean;
  onBuy?: (product: Record<string, unknown>) => void;
}

export default function ScheduleRowButton({ row, category, showroomId, businessName, themeColor, preview = false, onBuy }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('class-enrolment', true);
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const enrolRow = on && category === 'Education' && !row.product_id && !!row.title?.trim();
  const free = /^(free|included)\b/i.test(row.price?.trim() ?? '');

  if (!enrolRow) {
    return (
      <Button size="sm" className="h-8 rounded-full text-xs text-white px-3" style={{ backgroundColor: fillForWhiteText(themeColor) }}
        onClick={() => onBuy?.({ title: row.title || 'Event', listed_price: row.price, product_id: row.product_id })}>
        {t('site.schedule.book')}
      </Button>
    );
  }
  return (
    <>
      <Button size="sm" className="h-8 rounded-full text-xs text-white px-3" style={{ backgroundColor: fillForWhiteText(themeColor) }}
        disabled={preview || !showroomId} onClick={() => setOpen(true)} data-testid="schedule-enrol">
        {free ? t('site.classes.signUp') : t('site.classes.enrol')}
      </Button>
      {open && showroomId && (
        <EnrolSheet target={{ kind: 'row', showroomId, title: row.title!.trim(), date: row.date, price: row.price }} businessName={businessName}
          buyer={user ? { full_name: (user as { full_name?: string }).full_name, email: (user as { email?: string }).email } : null}
          onClose={() => setOpen(false)} />
      )}
    </>
  );
}
