/**
 * lib/nearbyOffers.ts: the businesses on the full-screen map and what they offer (GET /api/maps/nearby/offers,
 * backend/lib/nearbyOffers.ts; DECISIONS 2026-12-31 "Search the map for a product or service").
 */
import type { TFunction } from 'i18next';
import client from '@/lib/api/client';
import { formatAmount } from '@/lib/money';

export type OfferKind = 'product' | 'service' | 'room' | 'vehicle' | 'class' | 'tour';
export interface Offer { kind: OfferKind; id: string; name: string; price: string | null; currency: string; image: string | null; free: boolean }
export interface OfferBusiness {
  id: string; owner_id: string; business_name: string | null; business_type: string | null; business_main_category: string | null;
  business_category: string | null; logo_url: string | null; average_rating: string | null; review_count: number | null;
  /** The published website, when there is one. */
  site_id: string | null;
  latitude: number | string | null; longitude: number | string | null; distance_km: number | null;
  /** True when this is the exact place (the address is public); otherwise it is within about 1 km. */
  exact: boolean;
  offers: Offer[]; offer_count: number; from_price: string | null; from_currency: string | null;
}
export interface NearbyOffers { radius_km: number; businesses: OfferBusiness[]; unplaced: OfferBusiness[] }

export async function nearbyOffers(params: { q: string; lat: number; lon: number; radiusKm: number }): Promise<NearbyOffers> {
  const { q, lat, lon, radiusKm } = params;
  return (await client.get('/api/maps/nearby/offers', { params: { ...(q ? { q } : {}), lat, lon, radius_km: radiusKm } })).data;
}

/** How far to look next when nothing is found: clearly further, up to the 100 km the maps allow. */
export function widerRadius(km: number): number | null {
  return km >= 100 ? null : [10, 25, 50].find((step) => step >= km * 1.5) ?? 100;
}

export function offerPrice(offer: Offer, t: TFunction): string {
  if (offer.free) return t('fullMap.free');
  if (offer.price === null) return t('fullMap.onRequest');
  const price = `${formatAmount(offer.price)} ${offer.currency}`;
  if (offer.kind === 'room') return t('fullMap.perNight', { price });
  return offer.kind === 'vehicle' ? t('fullMap.perDay', { price }) : price;
}

/** The short price on a marker: the lowest of everything that matched. Empty when no price is known. */
export function markerPrice(business: OfferBusiness, t: TFunction): string {
  if (business.from_price === null) return '';
  if (Number(business.from_price) === 0) return t('fullMap.free');
  const price = `${formatAmount(business.from_price)} ${business.from_currency ?? ''}`.trim();
  return business.offer_count > 1 ? t('fullMap.from', { price }) : price;
}

const BY_KIND: Partial<Record<OfferKind, string>> = { room: '🛏️', vehicle: '🚗', class: '🎓', tour: '🧭' };
/** The first line that fits the business's name, type or category wins, so the narrow ones come first. */
const BY_WORD: Array<[RegExp, string]> = [
  [/coffee|café|cafe\b|buna|juice/i, '☕'], [/bakery|pastry|cake|dessert/i, '🍰'], [/pharmacy|drugstore/i, '💊'],
  [/hair|barber|salon|grooming/i, '✂️'], [/hotel|guesthouse|lodge|resort|hostel|breakfast/i, '🛏️'], [/gym|fitness|yoga|sport/i, '🏋️'],
  [/car\b|auto|garage|taxi|bajaj|vehicle/i, '🚗'], [/electronic|phone|computer/i, '📱'], [/fashion|cloth|textile/i, '👗'],
  [/grocery|supermarket|market/i, '🛒'], [/tour|travel/i, '🧭'], [/real ?estate|property/i, '🏠'],
  [/restaurant|food|beverage/i, '🍽️'], [/beauty/i, '💄'], [/health|medical|clinic|dental/i, '🩺'], [/construction|contractor/i, '🏗️'],
  [/transport|logistics/i, '🚚'], [/education|school|course/i, '🎓'], [/agricultur|farm/i, '🌱'], [/hospitality|event/i, '🎉'],
  [/professional|service|consult|law|account/i, '💼'],
];

/** The small picture of what kind of place this is, chosen from what was found and then from the business. */
export function businessPicture(business: OfferBusiness): string {
  const kind = business.offers[0]?.kind;
  if (kind && BY_KIND[kind]) return BY_KIND[kind]!;
  for (const text of [business.business_type, business.business_name, business.business_main_category, business.business_category]) {
    const found = text && BY_WORD.find(([words]) => words.test(text));
    if (found) return found[1];
  }
  return '🛍️';
}

/** Where the person orders or books what was found. Bookings are made on the business's website. */
export function offerAction(business: OfferBusiness): { href: string; label: 'order' | 'book' } | null {
  const offer = business.offers[0];
  if (!offer) return null;
  if (offer.kind === 'product') return { href: `/products/${offer.id}`, label: 'order' };
  return business.site_id ? { href: `/showrooms/${business.site_id}`, label: 'book' } : null;
}

/** Directions only to an exact, public address: a rounded place would lead people to the wrong door. */
export function directionsHref(business: OfferBusiness): string | null {
  return business.exact && business.latitude != null && business.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}` : null;
}
