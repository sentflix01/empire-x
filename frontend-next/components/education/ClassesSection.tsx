'use client'
/**
 * ClassesSection — the "Classes & courses" website section (Education audit
 * F-002/F-003; flag class_enrolment). Builder A. Each class shows its start
 * date, days and times, price and places left; "Enrol" (or "Full · join the
 * waiting list") opens the EnrolSheet. In the Studio preview and for the
 * owner it links to the Classes page where classes are managed.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
import { listClasses, type SchoolClass } from '@/lib/api/classes';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';
import { classPrice } from '@/lib/education';
import { formatDay, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import EnrolSheet from './EnrolSheet';
import { useTranslation } from 'react-i18next';

interface Props {
  sectionIndex: number;
  title: string;
  description?: string | null;
  businessId: string | null;
  businessName?: string | null;
  themeColor: string;
  isOwner?: boolean;
  preview?: boolean;
}

export default function ClassesSection({ sectionIndex, title, description, businessId, businessName, themeColor, isOwner = false, preview = false }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('class-enrolment', true);
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [enrolling, setEnrolling] = useState<SchoolClass | null>(null);
  /** Bumped when the enrol sheet closes, so places left are read again. */
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!businessId || !on) { setClasses([]); return; }
    let live = true;
    listClasses(businessId).then((list) => { if (live) setClasses(list.filter((c) => c.active !== false && c.starts_on >= todayDay())); }).catch(() => { if (live) setClasses([]); });
    return () => { live = false; };
  }, [businessId, on, refresh]);

  if (!on) return null;
  const owner = isOwner || preview;

  return (
    <section id={`section-${sectionIndex}`} aria-labelledby={`classes-title-${sectionIndex}`} className="px-5 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-end justify-between gap-3 mb-1 flex-wrap">
          <h2 id={`classes-title-${sectionIndex}`} className="font-display text-lg font-bold">{title}</h2>
          {owner && (
            <Link href={businessId ? `/business/classes?business=${encodeURIComponent(businessId)}` : '/business/classes'} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              {t('site.classes.manage')}
            </Link>
          )}
        </div>
        {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
        {classes === null ? (
          <div className="h-24 rounded-xl bg-secondary/40 animate-pulse" aria-hidden="true" />
        ) : classes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{owner ? t('site.classes.noneOwner') : t('site.classes.noneVisitor')}</p>
        ) : (
          <ul className="grid gap-3">
            {classes.map((c) => {
              const full = c.seats_left <= 0;
              return (
                <li key={c.id} data-testid="class-card" className="rounded-2xl border border-border/50 bg-card p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-3">
                    <GraduationCap className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" style={{ color: themeColor }} />
                    <div className="min-w-0">
                      <h3 className="font-semibold">{c.name}{c.for_children && <span className="ml-2 text-xs font-normal text-muted-foreground">{t('site.classes.forChildren')}</span>}</h3>
                      <p className="text-sm text-muted-foreground">{t('site.classes.starts', { date: formatDay(c.starts_on) })}{c.schedule_text ? ` · ${c.schedule_text}` : ''}{c.weeks ? ` · ${t('site.classes.weeks', { count: c.weeks })}` : ''}</p>
                      {c.description && <p className="text-sm text-muted-foreground">{c.description}</p>}
                      <p className="text-sm"><strong>{c.is_free ? t('site.classes.free') : classPrice(c)}</strong> · <span data-testid="class-seats">{full ? t('site.classes.full') : t('site.classes.placesLeft', { count: c.seats_left })}</span></p>
                    </div>
                  </div>
                  {!isOwner && (
                    <button type="button" onClick={() => setEnrolling(c)} disabled={preview}
                      className={full ? 'rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-60' : 'rounded-full px-4 py-2 text-sm font-medium text-white disabled:opacity-60'}
                      style={full ? undefined : { backgroundColor: fillForWhiteText(themeColor) }}>
                      {full ? t('site.classes.fullJoin') : c.is_free ? t('site.classes.signUp') : t('site.classes.enrol')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {preview && <p className="mt-3 text-xs text-muted-foreground">{t('site.classes.previewNote')}</p>}
      </div>
      {enrolling && <EnrolSheet target={{ kind: 'class', cls: enrolling }} businessName={businessName}
        buyer={user ? { full_name: (user as { full_name?: string }).full_name, email: (user as { email?: string }).email } : null} onClose={() => { setEnrolling(null); setRefresh((n) => n + 1); }} />}
    </section>
  );
}
