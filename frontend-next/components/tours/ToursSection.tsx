'use client'
/**
 * ToursSection — the "Tours & departures" website section (Hospitality &
 * Tourism audit F-002; flag tour_departures). Builder A. Each tour shows its
 * days, a price per person, what is and is not included, the itinerary and
 * its next departure dates with seats left; "Book seats" opens the
 * TourBookingSheet. In the Studio preview and for the owner it links to the
 * Tours page where tours and dates are managed.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Map as MapIcon } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { listTours, type Tour } from '@/lib/api/tours';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';
import { formatDay, todayDay } from '@/lib/roomDates';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { useTranslation } from 'react-i18next';
import TourBookingSheet from './TourBookingSheet';

interface Props {
  sectionIndex: number;
  title: string;
  description?: string | null;
  policy?: string | null;
  businessId: string | null;
  businessName?: string | null;
  themeColor: string;
  isOwner?: boolean;
  preview?: boolean;
}

export default function ToursSection({ sectionIndex, title, description, policy, businessId, businessName, themeColor, isOwner = false, preview = false }: Props) {
  const { t } = useTranslation();
  const on = useFeatureFlag('tour-departures', true);
  const { user } = useAuth();
  const [tours, setTours] = useState<Tour[] | null>(null);
  const [booking, setBooking] = useState<Tour | null>(null);

  useEffect(() => {
    if (!businessId || !on) { setTours([]); return; }
    let live = true;
    listTours(businessId).then((list) => { if (live) setTours(list.filter((tour) => tour.active)); }).catch(() => { if (live) setTours([]); });
    return () => { live = false; };
  }, [businessId, on]);

  if (!on) return null;
  const owner = isOwner || preview;

  return (
    <section id={`section-${sectionIndex}`} aria-labelledby={`tours-title-${sectionIndex}`} className="px-5 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-end justify-between gap-3 mb-1 flex-wrap">
          <h2 id={`tours-title-${sectionIndex}`} className="font-display text-lg font-bold">{title}</h2>
          {owner && (
            <Link href={businessId ? `/business/tours?business=${encodeURIComponent(businessId)}` : '/business/tours'} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              {t('site.tours.manage')}
            </Link>
          )}
        </div>
        {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
        {tours === null ? (
          <div className="h-24 rounded-xl bg-secondary/40 animate-pulse" aria-hidden="true" />
        ) : tours.length === 0 ? (
          <p className="text-sm text-muted-foreground">{owner ? t('site.tours.noneOwner') : t('site.tours.none')}</p>
        ) : (
          <ul className="grid gap-4">
            {tours.map((tour) => {
              // The owner's list also holds closed and past dates; show only those a traveller could book.
              const next = tour.departures.filter((d) => d.seats_left > 0 && d.active !== false && d.start_date > todayDay()).slice(0, 4);
              return (
                <li key={tour.id} data-testid="tour-card" className="rounded-2xl border border-border/50 bg-card overflow-hidden sm:flex">
                  <div className="relative aspect-[16/9] sm:aspect-auto sm:w-48 shrink-0 bg-secondary/50 flex items-center justify-center">
                    {tour.photo_url
                      ? <SafeImage src={tour.photo_url} alt={tour.name} className="w-full h-full object-cover" fallback={<MapIcon className="w-8 h-8 text-muted-foreground" aria-hidden="true" />} />
                      : <MapIcon className="w-8 h-8 text-muted-foreground" aria-hidden="true" />}
                  </div>
                  <div className="p-4 flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-semibold">{tour.name}</h3>
                      <p className="text-sm"><strong>{tour.price_per_person.toLocaleString()} {tour.currency}</strong> <span className="text-muted-foreground">{t('site.tours.perPerson')}</span></p>
                    </div>
                    <p className="text-xs text-muted-foreground">{t('site.tours.days', { count: tour.days })}</p>
                    {tour.description && <p className="text-sm text-muted-foreground">{tour.description}</p>}
                    {(tour.included || tour.not_included) && (
                      <dl className="grid gap-1 text-sm sm:grid-cols-2">
                        {tour.included && <div><dt className="font-medium">{t('site.tours.included')}</dt><dd className="text-muted-foreground whitespace-pre-line">{tour.included}</dd></div>}
                        {tour.not_included && <div><dt className="font-medium">{t('site.tours.notIncluded')}</dt><dd className="text-muted-foreground whitespace-pre-line">{tour.not_included}</dd></div>}
                      </dl>
                    )}
                    {tour.itinerary && (
                      <details className="text-sm">
                        <summary className="cursor-pointer font-medium">{t('site.tours.dayByDay')}</summary>
                        <p className="mt-1 text-muted-foreground whitespace-pre-line">{tour.itinerary}</p>
                      </details>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="flex items-center gap-1 text-xs text-muted-foreground" data-testid="tour-next-dates">
                        <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                        {next.length ? next.map((d) => t('site.tours.dateLeft', { date: formatDay(d.start_date), count: d.seats_left })).join(' · ') : t('site.tours.noDates')}
                      </p>
                      {!isOwner && (
                        <button type="button" onClick={() => setBooking(tour)} disabled={preview || !next.length}
                          className="rounded-full px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                          style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                          {t('site.tours.bookSeats')}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {preview && <p className="mt-3 text-xs text-muted-foreground">{t('rooms.previewNote')}</p>}
      </div>
      {booking && <TourBookingSheet tour={booking} policy={policy} businessName={businessName} buyer={user ? { full_name: (user as { full_name?: string }).full_name, email: (user as { email?: string }).email } : null} onClose={() => setBooking(null)} />}
    </section>
  );
}
