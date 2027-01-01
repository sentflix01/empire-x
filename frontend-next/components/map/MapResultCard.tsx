'use client';
import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Navigation, ShoppingBag, Store } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { RatingSummary } from '@/components/ui/Stars';
import { formatPersonDistance } from '@/lib/personDistance';
import { firstImage } from '@/lib/spotlightTiles';
import { businessPicture, directionsHref, offerAction, offerPrice, type OfferBusiness } from '@/lib/nearbyOffers';

const ACTION = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold';

/** One business in the list. Choosing it marks it on the map and shows what to do next. */
export default function MapResultCard({ business, selected, onSelect, onOpen }: {
  business: OfferBusiness; selected: boolean; onSelect: () => void; onOpen: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => { if (selected) ref.current?.scrollIntoView?.({ block: 'nearest' }); }, [selected]);
  const picture = <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-2xl">{businessPicture(business)}</span>;
  const photo = business.offers.map((o) => firstImage(o.image) ?? (o.kind === 'product' ? null : o.image)).find(Boolean) ?? business.logo_url;
  const action = offerAction(business);
  const directions = directionsHref(business);
  const more = business.offer_count - business.offers.length;

  return (
    <li ref={ref} className={`scroll-mb-24 rounded-xl border ${selected ? 'border-primary bg-primary-subtle' : 'border-transparent'}`}>
      <button type="button" onClick={onSelect} aria-expanded={selected} className="flex w-full items-start gap-3 rounded-xl p-2 text-left hover:bg-secondary/60">
        <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-secondary">
          {photo ? <SafeImage src={photo} alt="" sizes="64px" className="object-cover" fallback={picture} /> : picture}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{business.business_name || t('fullMap.business')}</span>
          {business.offers.map((offer) => (
            <span key={offer.id} className="flex justify-between gap-2 text-xs">
              <span className="truncate">{offer.name}</span>
              <span className="shrink-0 font-semibold">{offerPrice(offer, t)}</span>
            </span>
          ))}
          {more > 0 && <span className="block text-xs text-muted-foreground">{t('fullMap.more', { count: more })}</span>}
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {formatPersonDistance(business.distance_km)}
            <RatingSummary average={business.average_rating} count={business.review_count} />
          </span>
        </span>
      </button>
      {selected && (
        <div className="flex flex-wrap gap-2 px-2 pb-2">
          {action && (
            <Link href={action.href} className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary-hover`}>
              <ShoppingBag className="h-4 w-4" aria-hidden="true" /> {t(`fullMap.${action.label}`)}
            </Link>
          )}
          {action?.label !== 'book' && (business.site_id
            ? <Link href={`/showrooms/${business.site_id}`} className={`${ACTION} border border-border bg-card hover:bg-secondary`}><Store className="h-4 w-4" aria-hidden="true" /> {t('fullMap.openBusiness')}</Link>
            : <button type="button" onClick={onOpen} className={`${ACTION} border border-border bg-card hover:bg-secondary`}><Store className="h-4 w-4" aria-hidden="true" /> {t('fullMap.openBusiness')}</button>)}
          {directions && (
            <a href={directions} target="_blank" rel="noopener noreferrer" className={`${ACTION} border border-border bg-card hover:bg-secondary`}>
              <Navigation className="h-4 w-4" aria-hidden="true" /> {t('fullMap.directions')}
            </a>
          )}
          {!directions && business.distance_km !== null && <p className="basis-full text-xs text-muted-foreground">{t('fullMap.areaOnly')}</p>}
        </div>
      )}
    </li>
  );
}
