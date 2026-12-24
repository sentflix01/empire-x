import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { optionalAuth } from '../middleware/auth';
import { ownerActiveSql, productNotPrivateSql } from '../lib/siteVisibility';
import {
  boundingBox, boundingBoxSql, clampRadiusKm, gridDistanceKm, privacyDistanceKm, protectCoordinates, roundedDistanceKm, snapPoint, snappedCoordinateSql,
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
  // Only rows that can be within the radius are read (NB-513); the distance filter below decides.
  const box = boundingBox(cell, radiusKm);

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
         AND ${boundingBoxSql('latitude', 'longitude', box)}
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
        `SELECT id,owner_id,business_name,business_category,business_logo_url AS logo_url,CASE WHEN 'business_address' = ANY(public_contact_fields) THEN business_address END AS address,('business_address' = ANY(COALESCE(public_contact_fields,'{}'))) AS address_public,latitude,longitude
         FROM businesses
         WHERE owner_id = ANY($1::uuid[])
           AND latitude IS NOT NULL AND longitude IS NOT NULL
           AND ${boundingBoxSql('latitude', 'longitude', box)}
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

router.get('/nearby', optionalAuth, async (req: Request, res: Response) => {
  const { lat, lon, type = 'all', radius = '10', limit = '50' } = req.query as Record<string, string>;
  if (!lat || !lon) { res.status(400).json({ error: 'lat and lon are required' }); return; }
  const uLat = parseFloat(lat), uLon = parseFloat(lon);
  if (isNaN(uLat) || isNaN(uLon)) { res.status(400).json({ error: 'Invalid coordinates' }); return; }
  // At least 1 km, in 0.5 km steps, at most 100 km; a missing or invalid value means 10 km.
  const radiusKm = clampRadiusKm(radius, MAPS_MAX_RADIUS_KM) ?? DEFAULT_RADIUS_KM;
  const viewer = { lat: uLat, lon: uLon };
  const cell = snapPoint(viewer);
  // Only rows that can be within the radius are read (NB-513); the distance filter below decides.
  const box = boundingBox(cell, radiusKm);
  const lim = Math.min(parseInt(limit) || 50, 200);
  const results: Record<string, unknown[]> = {};
  const realProductFilter = (req.realOnly ? 'AND seller_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)' : '') + (req.user ? '' : ` AND ${productNotPrivateSql('products')}`);
  const realBusinessFilter = (req.realOnly ? 'AND owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)' : '') + (req.user ? '' : " AND visibility = 'public'");
  const realPeopleJoin = req.realOnly ? 'JOIN users u ON u.id=up.user_id AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';

  try {
    if (type === 'all' || type === 'products') {
      const { rows } = await pool.query(
        `SELECT id,seller_id,title,price,currency,images,category,latitude,longitude FROM ${PRODUCTS_WITH_PLACE} WHERE status='active' AND latitude IS NOT NULL AND longitude IS NOT NULL AND ${boundingBoxSql('latitude', 'longitude', box)} ${realProductFilter} ORDER BY ABS(${snappedLat} - $2::float) + ABS(${snappedLon} - $3::float), id LIMIT $1`,
        [lim * 3, cell.lat, cell.lon],
      );
      results.products = protectRows(attachDistances(rows, viewer).filter((r) => r.distance_km <= radiusKm).slice(0, lim));
    }
    if (type === 'all' || type === 'businesses') {
      const { rows } = await pool.query(
        `SELECT id,owner_id,business_name AS name,business_name,business_category AS category,business_category,business_logo_url AS logo_url,CASE WHEN 'business_address' = ANY(public_contact_fields) THEN business_address END AS address,('business_address' = ANY(COALESCE(public_contact_fields,'{}'))) AS address_public,latitude,longitude FROM businesses WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND ${boundingBoxSql('latitude', 'longitude', box)} AND ${ownerActiveSql('businesses.owner_id')} ${realBusinessFilter} ORDER BY ABS(${snappedLat} - $2::float) + ABS(${snappedLon} - $3::float), id LIMIT $1`,
        [lim * 3, cell.lat, cell.lon],
      );
      results.businesses = protectRows(attachDistances(rows, viewer).filter((r) => r.distance_km <= radiusKm).slice(0, lim));
    }
    // People are personal content: signed-in users only. Their coordinates never
    // leave the server: each person gets a distance rounded up to 0.5 km. People
    // who turned off "appear in search", and anyone blocked either way, are left out.
    // The filter and the nearest-first order use the distance between grid
    // cells (viewer and person both snapped), ties broken by user id, so
    // probing from chosen points cannot place anyone inside their cell (NB-006).
    if (req.user && (type === 'all' || type === 'people')) {
      const { rows } = await pool.query(
        `SELECT up.user_id,up.display_name,up.avatar_url,up.headline,up.is_verified,up.latitude,up.longitude
         FROM user_profiles up ${realPeopleJoin}
         WHERE up.latitude IS NOT NULL AND up.longitude IS NOT NULL
           AND ${boundingBoxSql('up.latitude', 'up.longitude', box)}
           AND up.user_id <> $2
           AND COALESCE(up.searchable, TRUE)
           AND NOT EXISTS (SELECT 1 FROM blocks sb WHERE (sb.blocker_id=$2 AND sb.blocked_id=up.user_id) OR (sb.blocker_id=up.user_id AND sb.blocked_id=$2))
         ORDER BY ABS(${snappedCoordinateSql('up.latitude')} - $3::float) + ABS(${snappedCoordinateSql('up.longitude')} - $4::float), up.user_id
         LIMIT $1`,
        [lim * 3, req.user.id, cell.lat, cell.lon],
      );
      results.people = rows
        .map((r) => ({
          row: r,
          gridKm: gridDistanceKm(viewer, { lat: parseFloat(r.latitude), lon: parseFloat(r.longitude) }),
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
          distance_km: roundedDistanceKm(gridKm),
          distance_approx: true,
        }));
    }
    res.json(results);
  } catch { res.status(500).json({ error: 'Failed to fetch nearby data' }); }
});

module.exports = router;
