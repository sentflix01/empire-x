/**
 * lib/nearbyOffers.ts: "who near me has this?" on the full-screen map
 * (DECISIONS 2026-12-31 "Search the map for a product or service").
 *
 * One result per business, nearest first, with the products, bookable services, rooms, vehicles, classes and tours that
 * match. Without words it lists every business nearby. Only businesses the viewer may open are listed: live plan, owner
 * not deleted, and public for guests. Where each one is shown follows lib/locationPrivacy.ts.
 */
import pool from '../db/pool';
import { liveSubscriptionSql } from './liveBusinessSql';
import { addressPublicSql, privacyDistanceKm, protectCoordinates, roundedDistanceKm, snapPoint, snappedCoordinateSql, type GeoPoint } from './locationPrivacy';
import { ownerActiveSql } from './siteVisibility';

export type OfferKind = 'product' | 'service' | 'room' | 'vehicle' | 'class' | 'tour';
export interface Offer { kind: OfferKind; id: string; name: string; price: string | null; currency: string; image: string | null; free: boolean }
export interface OfferBusiness {
  id: string; owner_id: string; business_name: string | null; business_type: string | null; business_main_category: string | null;
  business_category: string | null; logo_url: string | null; average_rating: string | null; review_count: number | null; site_id: string | null;
  latitude: number | null; longitude: number | null; distance_km: number | null; exact: boolean;
  offers: Offer[]; offer_count: number; from_price: string | null; from_currency: string | null;
}

const MAX_WORDS = 6;
const MAX_BUSINESSES = 100;
const MAX_UNPLACED = 10;
const OFFERS_SHOWN = 3;
/** Read from the database before the exact radius check. */
const MAX_CANDIDATES = 400;

/** Words that say where or how, not what. */
const FILLER = new Set(['a', 'an', 'and', 'at', 'by', 'close', 'closest', 'find', 'for', 'in', 'me', 'my', 'near', 'nearby', 'nearest', 'of', 'on', 'or', 'show', 'the', 'to', 'with']);

/**
 * One Postgres pattern per word. A plural finds the singular and the other way round. A short English word must be a
 * whole word, so "car" does not find "Care" and "tour" does not find "Tourism"; longer words, and words in other
 * alphabets, are found inside a word too ("phone" in "iPhone").
 */
export function searchPatterns(query: string): string[] {
  const words = query.toLowerCase().split(/[\s,;/]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter((w) => w && !FILLER.has(w));
  return [...new Set(words)].slice(0, MAX_WORDS).map((word) => {
    const literal = (text: string) => text.replace(/[\\^$.*+?()[\]{}|-]/g, '\\$&');
    if (!/^[a-z]+$/.test(word)) return literal(word);
    if (/^[a-z]{2,}ies$/.test(word)) return `\\m${word.slice(0, -3)}(y|ies)`;
    let stem = word;
    if (/(ss|x|ch|sh)es$/.test(word)) stem = word.slice(0, -2);
    else if (word.length > 3 && /[^su]s$/.test(word)) stem = word.slice(0, -1);
    return stem.length <= 4 ? `\\m${stem}(s|es)?\\M` : stem;
  });
}

const BUSINESS_TEXT = `concat_ws(' ', b.business_name, b.business_type, b.business_main_category, b.business_category)`;

/** Everything business `b` offers now. `words` adds what people call it, so "hotel room" finds a "Deluxe double". */
const OFFERS_OF_B = `(
  SELECT 'product' AS kind, p.id, p.title AS name, p.price, p.currency, p.images::text AS image, FALSE AS free,
         concat_ws(' ', p.title, p.category, p.description) AS words
    FROM products p
   WHERE p.seller_id = b.owner_id AND p.status = 'active'
     AND b.id = COALESCE(p.business_id, (SELECT ps.business_id FROM showrooms ps WHERE ps.id = p.showroom_id),
       CASE WHEN (SELECT COUNT(*) FROM businesses mine WHERE mine.owner_id = b.owner_id) = 1 THEN b.id END)
  UNION ALL
  SELECT 'service', s.id, s.name, s.price, s.currency, NULL, FALSE, concat_ws(' ', s.name, s.description, 'service appointment')
    FROM appointment_services s WHERE s.business_id = b.id AND s.active
  UNION ALL
  SELECT CASE WHEN r.kind = 'vehicle' THEN 'vehicle' ELSE 'room' END, r.id, r.name, r.price_per_night, r.currency, r.photo_url, FALSE,
         concat_ws(' ', r.name, r.description, CASE WHEN r.kind = 'vehicle' THEN 'car vehicle rental hire' ELSE 'room hotel stay' END)
    FROM room_types r WHERE r.business_id = b.id AND r.active
  UNION ALL
  SELECT 'class', c.id, c.name, c.price, c.currency, NULL, c.is_free, concat_ws(' ', c.name, c.description, 'class course lesson')
    FROM classes c WHERE c.business_id = b.id AND c.active AND c.starts_on >= (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date
  UNION ALL
  SELECT 'tour', t.id, t.name, t.price_per_person, t.currency, t.photo_url, FALSE, concat_ws(' ', t.name, t.description, 'tour trip')
    FROM tours t WHERE t.business_id = b.id AND t.active
)`;

/** An offer matches when it holds one of the words itself, and every word is in it or in its business's name or type. */
const OFFER_MATCHES = (patterns: string) => `(o.words ~* ANY(${patterns}) AND concat_ws(' ', o.words, ${BUSINESS_TEXT}) ~* ALL(${patterns}))`;

interface Row extends Record<string, unknown> { id: string; latitude: string | null; longitude: string | null; address_public: boolean }

export async function findNearbyOffers(input: {
  query: string; viewer: GeoPoint; radiusKm: number; guest: boolean; realOnly?: boolean;
}): Promise<{ businesses: OfferBusiness[]; unplaced: OfferBusiness[] }> {
  const patterns = searchPatterns(input.query);
  const cell = snapPoint(input.viewer);
  // A box a little wider than the circle; the real distance is checked below.
  const latSpan = input.radiusKm / 110 + 0.02;
  const lonSpan = Math.min(180, input.radiusKm / (111 * Math.max(0.05, Math.cos((cell.lat * Math.PI) / 180))) + 0.02);
  const [lat, lon] = [snappedCoordinateSql('b.latitude'), snappedCoordinateSql('b.longitude')];
  const matches = `(cardinality($1::text[]) = 0 OR concat_ws(' ', ${BUSINESS_TEXT}, b.business_description) ~* ALL($1::text[])
    OR EXISTS (SELECT 1 FROM ${OFFERS_OF_B} o WHERE ${OFFER_MATCHES('$1::text[]')}))`;
  const visible = `EXISTS (SELECT 1 FROM business_subscriptions sub WHERE sub.business_id = b.id AND ${liveSubscriptionSql('sub')})
    AND ${ownerActiveSql('b.owner_id')}
    ${input.guest ? "AND b.visibility = 'public'" : ''}
    ${input.realOnly ? 'AND b.owner_id IN (SELECT id FROM users WHERE NOT is_seed AND NOT is_demo)' : ''}`;
  const columns = `b.id, b.owner_id, b.business_name, b.business_type, b.business_main_category, b.business_category,
    b.business_logo_url AS logo_url, b.average_rating, b.review_count, b.latitude, b.longitude, ${addressPublicSql('b')} AS address_public,
    (SELECT s.id FROM showrooms s WHERE s.business_id = b.id AND s.status = 'published' AND (s.expires_at IS NULL OR s.expires_at > NOW())
      ORDER BY s.created_at LIMIT 1) AS site_id`;

  const [placed, unplacedRows] = await Promise.all([
    pool.query<Row>(
      `SELECT ${columns} FROM businesses b
        WHERE ${lat} BETWEEN $2::float8 - $4::float8 AND $2::float8 + $4::float8 AND ${lon} BETWEEN $3::float8 - $5::float8 AND $3::float8 + $5::float8
          AND ${visible} AND ${matches}
        ORDER BY ABS(${lat} - $2::float8) + ABS(${lon} - $3::float8), b.id LIMIT ${MAX_CANDIDATES}`,
      [patterns, cell.lat, cell.lon, latSpan, lonSpan],
    ),
    // Found by a search but without a place on the map: listed, so they are not lost.
    patterns.length ? pool.query<Row>(
      `SELECT ${columns} FROM businesses b WHERE (b.latitude IS NULL OR b.longitude IS NULL) AND ${visible} AND ${matches}
        ORDER BY b.average_rating DESC NULLS LAST, b.business_name, b.id LIMIT ${MAX_UNPLACED}`,
      [patterns],
    ) : { rows: [] as Row[] },
  ]);

  const near = placed.rows
    .map((row) => ({ row, km: privacyDistanceKm(input.viewer, { lat: Number(row.latitude), lon: Number(row.longitude) }, row.address_public) }))
    .filter(({ km }) => km <= input.radiusKm)
    .sort((a, b) => a.km - b.km || a.row.id.localeCompare(b.row.id))
    .slice(0, MAX_BUSINESSES);

  const offers = new Map<string, { list: Offer[]; count: number; fromPrice: string | null; fromCurrency: string | null }>();
  const ids = [...near.map(({ row }) => row.id), ...unplacedRows.rows.map((row) => row.id)];
  if (patterns.length && ids.length) {
    const { rows } = await pool.query(
      `SELECT * FROM (
         SELECT b.id AS business_id, o.kind, o.id, o.name, o.price, o.currency, o.image, o.free,
                COUNT(*) OVER (PARTITION BY b.id)::int AS total,
                MIN(CASE WHEN o.free THEN 0 ELSE o.price END) OVER (PARTITION BY b.id, o.currency) AS lowest,
                ROW_NUMBER() OVER (PARTITION BY b.id ORDER BY (o.name ~* ANY($1::text[])) DESC, o.price NULLS LAST, o.name, o.id) AS place
           FROM businesses b CROSS JOIN LATERAL ${OFFERS_OF_B} o
          WHERE b.id = ANY($2::uuid[]) AND ${OFFER_MATCHES('$1::text[]')}
       ) found WHERE place <= ${OFFERS_SHOWN} ORDER BY business_id, place`,
      [patterns, ids],
    );
    for (const { business_id: id, total, lowest, place: _place, ...offer } of rows) {
      const entry = offers.get(id) ?? { list: [] as Offer[], count: Number(total), fromPrice: null as string | null, fromCurrency: null as string | null };
      if (entry.fromPrice === null && lowest !== null) { entry.fromPrice = lowest; entry.fromCurrency = offer.currency; }
      entry.list.push(offer as Offer);
      offers.set(id, entry);
    }
  }

  const present = (row: Row, km: number | null): OfferBusiness => {
    const { address_public: exact, ...rest } = row;
    const found = offers.get(row.id);
    return {
      ...protectCoordinates(rest, exact), distance_km: km === null ? null : roundedDistanceKm(km), exact: exact && km !== null,
      offers: found?.list ?? [], offer_count: found?.count ?? 0, from_price: found?.fromPrice ?? null, from_currency: found?.fromCurrency ?? null,
    } as unknown as OfferBusiness;
  };
  return { businesses: near.map(({ row, km }) => present(row, km)), unplaced: unplacedRows.rows.map((row) => present(row, null)) };
}
