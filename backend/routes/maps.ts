import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { optionalAuth } from '../middleware/auth';
import { placesSharedWith } from '../lib/locationSharing';
import logger from '../lib/logger';
import { findNearbyOffers } from '../lib/nearbyOffers';
import { ownerActiveSql, productNotPrivateSql } from '../lib/siteVisibility';
import {
  clampRadiusKm, gridDistanceKm, privacyDistanceKm, protectCoordinates, roundedDistanceKm, snapPoint, snapToGrid, snappedCoordinateSql,
  type GeoPoint,
} from '../lib/locationPrivacy';

const router = Router();

/** The maps accept 1–100 km (the DistanceRange slider's range). */
const MAPS_MAX_RADIUS_KM = 100;
const DEFAULT_RADIUS_KM = 10;

// Candidate rows are pre-selected by their grid cell, never by the exact pin,
// so the LIMIT cannot leak more than the distance does (NB-006).
const snappedLat = snappedCoordinateSql('latitude');
const snappedLon = snappedCoordinateSql('longitude');

/**
 * Products with a place: a product's own coordinates, or else its business's
 * (products are created without coordinates, so without this the Nearby map
 * found no product of any real shop). Product pins are always rounded to
 * about 1 km (protectRows: no `address_public`), so this shows no more than
 * the business's own pin does.
 */
const PRODUCTS_WITH_PLACE = `(SELECT p.id, p.seller_id, p.title, p.description, p.price, p.currency, p.images, p.category,
    p.status, p.business_id, p.showroom_id,
    COALESCE(p.latitude, pb.latitude) AS latitude, COALESCE(p.longitude, pb.longitude) AS longitude
  FROM products p
  LEFT JOIN businesses pb ON pb.id = COALESCE(p.business_id, (SELECT ps.business_id FROM showrooms ps WHERE ps.id = p.showroom_id))) products`;

/**
 * What leaves the server: the distance rounded to 0.5 km and, unless the
 * exact pin may be shown (`address_public`), coordinates rounded to about 1 km.
 */
function protectRows<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.map((row) => {
    const { address_public: addressPublic, ...rest } = row as Record<string, unknown>;
    const out = protectCoordinates(rest, addressPublic === true);
    return { ...out, distance_km: roundedDistanceKm(out.distance_km) } as unknown as T;
  });
}

/**
 * Adds the distance the radius filter uses: between grid cells (viewer and
 * target both snapped, lib/locationPrivacy.ts), or exact for a business whose
 * owner made the street address public (`address_public`). Products and
 * hidden-address businesses never get an exact distance.
 */
function attachDistances<T extends { latitude?: unknown; longitude?: unknown; address_public?: unknown }>(rows: T[], viewer: GeoPoint): (T & { distance_km: number })[] {
  return rows.map((r) => ({
    ...r,
    distance_km: r.latitude != null && r.longitude != null
      ? Math.round(privacyDistanceKm(viewer, { lat: parseFloat(r.latitude as string), lon: parseFloat(r.longitude as string) }, r.address_public === true) * 10) / 10
      : 999,
  }));
}

router.get('/nearby/product-search', optionalAuth, async (req: Request, res: Response) => {
  const { q = '', lat, lon, radius_km = '10', category = '' } = req.query as Record<string, string>;
  const query = q.trim();
  const latitude = Number(lat);
  const longitude = Number(lon);
  const requestedRadius = Number(radius_km);

  if (query.length < 2 || query.length > 120) {
    res.status(400).json({ error: 'Search query must be between 2 and 120 characters' });
    return;
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required' });
    return;
  }
  if (!Number.isFinite(requestedRadius) || requestedRadius <= 0 || requestedRadius > MAPS_MAX_RADIUS_KM) {
    res.status(400).json({ error: 'radius_km must be greater than 0 and at most 100' });
    return;
  }
  // At least 1 km, in 0.5 km steps (a smaller value is raised to 1 km).
  const radiusKm = clampRadiusKm(requestedRadius, MAPS_MAX_RADIUS_KM) as number;
  const viewer = { lat: latitude, lon: longitude };
  const cell = snapPoint(viewer);

  // Guests never see private businesses (decision §7).
  const realOnlyProductFilter = (req.realOnly
    ? 'AND seller_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)'
    : '') + (req.user ? '' : ` AND ${productNotPrivateSql('products')}`);
  const realOnlyBusinessFilter = (req.realOnly
    ? 'AND owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)'
    : '') + (req.user ? '' : " AND visibility = 'public'");
  const pattern = `%${query}%`;

  try {
    const { rows: productRows } = await pool.query(
      `SELECT id,seller_id,title,description,price,currency,images,category,latitude,longitude
       FROM ${PRODUCTS_WITH_PLACE}
       WHERE status='active'
         AND latitude IS NOT NULL AND longitude IS NOT NULL
         AND (title ILIKE $1 OR COALESCE(description,'') ILIKE $1 OR COALESCE(category,'') ILIKE $1)
         AND ($4 = '' OR COALESCE(category,'') ILIKE $4)
         ${realOnlyProductFilter}
       ORDER BY ABS(${snappedLat} - $2::float) + ABS(${snappedLon} - $3::float), id
       LIMIT 500`,
      [pattern, cell.lat, cell.lon, category],
    );

    const products = attachDistances(productRows, viewer)
      .filter((product) => product.distance_km <= radiusKm)
      .slice(0, 100);
    const ownerIds = [...new Set(products.map((product) => product.seller_id).filter(Boolean))];

    let businesses: Array<Record<string, unknown>> = [];
    if (ownerIds.length) {
      const { rows: businessRows } = await pool.query(
        `SELECT id,owner_id,business_name,business_category,business_main_category,business_type,business_logo_url AS logo_url,CASE WHEN 'business_address' = ANY(public_contact_fields) THEN business_address END AS address,('business_address' = ANY(COALESCE(public_contact_fields,'{}'))) AS address_public,latitude,longitude
         FROM businesses
         WHERE owner_id = ANY($1::uuid[])
           AND latitude IS NOT NULL AND longitude IS NOT NULL
           AND ${ownerActiveSql('businesses.owner_id')}
           ${realOnlyBusinessFilter}
         LIMIT 200`,
        [ownerIds],
      );
      businesses = attachDistances(businessRows, viewer)
        .filter((business) => business.distance_km <= radiusKm)
        .map((business) => ({
          ...business,
          matched_products: protectRows(products.filter((product) => product.seller_id === business.owner_id)),
        }));
      businesses = protectRows(businesses);
    }

    const safeProducts = protectRows(products);
    res.json({
      businesses,
      geo_products: safeProducts,
      products_matched: safeProducts,
      total_matches: products.length,
    });
  } catch {
    res.status(500).json({ error: 'Failed to search nearby products' });
  }
});

/** The full-screen map: businesses near the viewer or, with `q`, only those that offer it (lib/nearbyOffers.ts). */
router.get('/nearby/offers', optionalAuth, async (req: Request, res: Response) => {
  const { q, lat, lon, radius_km: radius } = req.query as Record<string, unknown>;
  const query = typeof q === 'string' ? q.trim() : '';
  const viewer = { lat: typeof lat === 'string' && lat ? Number(lat) : NaN, lon: typeof lon === 'string' && lon ? Number(lon) : NaN };
  if (!(Math.abs(viewer.lat) <= 90) || !(Math.abs(viewer.lon) <= 180)) { res.status(400).json({ error: 'Valid lat and lon are required' }); return; }
  if (query.length > 120) { res.status(400).json({ error: 'q must be at most 120 characters' }); return; }
  try {
    const radiusKm = clampRadiusKm(radius, MAPS_MAX_RADIUS_KM) ?? DEFAULT_RADIUS_KM;
    res.json({ radius_km: radiusKm, ...await findNearbyOffers({ query, viewer, radiusKm, guest: !req.user, realOnly: req.realOnly }) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Nearby offers failed');
    res.status(500).json({ error: 'Failed to search the map' });
  }
});

router.get('/nearby', optionalAuth, async (req: Request, res: Response) => {
  const { lat, lon, type = 'all', radius = '10', limit = '50' } = req.query as Record<string, string>;
  if (!lat || !lon) { res.status(400).json({ error: 'lat and lon are required' }); return; }
  const uLat = parseFloat(lat), uLon = parseFloat(lon);
  if (isNaN(uLat) || isNaN(uLon)) { res.status(400).json({ error: 'Invalid coordinates' }); return; }
  // At least 1 km, in 0.5 km steps, at most 100 km; a missing or invalid value means 10 km.
  const radiusKm = clampRadiusKm(radius, MAPS_MAX_RADIUS_KM) ?? DEFAULT_RADIUS_KM;
  const viewer = { lat: uLat, lon: uLon };
  const cell = snapPoint(viewer);
  const lim = Math.min(parseInt(limit) || 50, 200);
  const results: Record<string, unknown[]> = {};
  const realProductFilter = (req.realOnly ? 'AND seller_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)' : '') + (req.user ? '' : ` AND ${productNotPrivateSql('products')}`);
  const realBusinessFilter = (req.realOnly ? 'AND owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)' : '') + (req.user ? '' : " AND visibility = 'public'");

  try {
    if (type === 'all' || type === 'products') {
      const { rows } = await pool.query(
        `SELECT id,seller_id,title,price,currency,images,category,latitude,longitude FROM ${PRODUCTS_WITH_PLACE} WHERE status='active' AND latitude IS NOT NULL AND longitude IS NOT NULL ${realProductFilter} ORDER BY ABS(${snappedLat} - $2::float) + ABS(${snappedLon} - $3::float), id LIMIT $1`,
        [lim * 3, cell.lat, cell.lon],
      );
      results.products = protectRows(attachDistances(rows, viewer).filter((r) => r.distance_km <= radiusKm).slice(0, lim));
    }
    if (type === 'all' || type === 'businesses') {
      const { rows } = await pool.query(
        `SELECT id,owner_id,business_name AS name,business_name,business_category AS category,business_category,business_main_category,business_type,business_logo_url AS logo_url,CASE WHEN 'business_address' = ANY(public_contact_fields) THEN business_address END AS address,('business_address' = ANY(COALESCE(public_contact_fields,'{}'))) AS address_public,latitude,longitude FROM businesses WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND ${ownerActiveSql('businesses.owner_id')} ${realBusinessFilter} ORDER BY ABS(${snappedLat} - $2::float) + ABS(${snappedLon} - $3::float), id LIMIT $1`,
        [lim * 3, cell.lat, cell.lon],
      );
      results.businesses = protectRows(attachDistances(rows, viewer).filter((r) => r.distance_km <= radiusKm).slice(0, lim));
    }
    // People: only friends who share their location with this viewer (lib/locationSharing.ts), so guests get none.
    // Their position was rounded to about 1 km before it was saved; the distance is rounded up to 0.5 km.
    // The filter and the nearest-first order use the distance between grid
    // cells (viewer and person both snapped), ties broken by user id, so
    // probing from chosen points cannot place anyone inside their cell (NB-006).
    if (req.user && (type === 'all' || type === 'people')) {
      const rows = await placesSharedWith(req.user.id, req.realOnly);
      results.people = rows
        .map((r) => ({
          row: r,
          gridKm: gridDistanceKm(viewer, { lat: r.latitude, lon: r.longitude }),
        }))
        .filter(({ gridKm }) => Number.isFinite(gridKm) && gridKm <= radiusKm)
        .sort((a, b) => a.gridKm - b.gridKm || String(a.row.user_id).localeCompare(String(b.row.user_id)))
        .slice(0, lim)
        .map(({ row, gridKm }) => ({
          user_id: row.user_id,
          display_name: row.display_name,
          avatar_url: row.avatar_url,
          headline: row.headline,
          is_verified: row.is_verified,
          latitude: snapToGrid(row.latitude),
          longitude: snapToGrid(row.longitude),
          located_at: row.located_at,
          distance_km: roundedDistanceKm(gridKm),
          distance_approx: true,
        }));
    }
    if (results.people) res.set('Cache-Control', 'private, no-store');
    res.json(results);
  } catch { res.status(500).json({ error: 'Failed to fetch nearby data' }); }
});

module.exports = router;
