/**
 * routes/feed.ts — The Business feed, built on the server.
 *
 * GET /api/feed/businesses?sort=nearest|recent&lat=&lon=&radius_km=&limit=&offset=
 *
 * Merges published sites (showrooms) and business profiles with the same
 * visibility rules as /api/showrooms and /api/businesses (real/demo, paid
 * plan, unexpired sites, guests see public businesses only), drops a
 * business that already has a site (linked to it, or with the same name),
 * and returns one ordered list:
 *   - sort=nearest (needs lat/lon): businesses with a map pin by distance,
 *     then those without a pin, newest first; with radius_km (1–100, chosen
 *     by the viewer, 0.5 km steps, smaller values raised to 1 km) only
 *     businesses within that distance. A business whose street address is
 *     private is measured between ~1 km grid cells (viewer and pin both
 *     snapped, NB-006); one with a public address keeps the exact distance;
 *   - sort=recent: newest first.
 * Each item carries `distance_km` (rounded up to 0.5 km, null without a pin;
 * never exact coordinates for a private address, lib/locationPrivacy.ts) and
 * `relationship` ('friend' when the viewer and the owner follow each other,
 * 'following' when only the viewer follows). Owners' display details come in
 * one map, so the client makes no per-owner requests. `rating_avg`/
 * `rating_count` come from verified customers' reviews (routes/businessReviews.ts).
 * Records carry only the columns and sections a card draws (lib/feedSections.ts,
 * audit NB-511); the site page loads the full site.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import { optionalAuth } from '../middleware/auth';
import { withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { listRecords, listNearestRecords } from '../utils/crud';
import { redactContactFields } from '../lib/contactPrivacy';
import { clampRadiusKm, privacyDistanceKm, roundedDistanceKm } from '../lib/locationPrivacy';
import { isAdminWithMfa } from '../lib/adminMfa';
import { feedCardSections, FEED_BUSINESS_COLUMNS, FEED_SHOWROOM_COLUMNS } from '../lib/feedSections';

const router = Router();

/** How many rows of each kind are considered before ordering (the nearest or the newest of each kind). */
const POOL_SIZE = 300;

const nameKey = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase();
const num = (value: unknown) => (value === null || value === undefined || value === '' ? NaN : Number(value));

type Item = { type: 'showroom' | 'business'; record: Record<string, unknown>; created: number; distance: number | null; ownerId: string; businessId: string };

router.get('/businesses', optionalAuth, async (req: Request, res: Response) => {
  const q = req.query as Record<string, string>;
  const sort = q.sort === 'nearest' ? 'nearest' : 'recent';
  const lat = num(q.lat);
  const lon = num(q.lon);
  const hasPoint = Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lon) && lon >= -180 && lon <= 180;
  if (sort === 'nearest' && !hasPoint) { res.status(400).json({ error: 'sort=nearest needs valid lat and lon' }); return; }
  // The viewer chooses how far to look (1–100 km); without it, nearest first has no limit.
  const radiusRaw = q.radius_km === undefined ? NaN : Number(q.radius_km);
  if (q.radius_km !== undefined && (!Number.isFinite(radiusRaw) || radiusRaw <= 0 || radiusRaw > 100)) {
    res.status(400).json({ error: 'radius_km must be greater than 0 and at most 100' });
    return;
  }
  // At least 1 km, in 0.5 km steps (NB-006).
  const radiusKm = sort === 'nearest' && Number.isFinite(radiusRaw) ? clampRadiusKm(radiusRaw, 100) : null;
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 20, 1), 30);
  const offset = Math.min(Math.max(parseInt(q.offset, 10) || 0, 0), POOL_SIZE * 2);
  const viewerId = req.user?.id ?? null;

  try {
    const scope = { realOnly: req.realOnly, paidBusinessGrace: true, publicOnly: !req.user };
    // Only the columns a card draws (audit NB-511: whole rows, with up to
    // 200,000 characters of site sections each, went out for every card).
    const businessScope = { ...scope, columns: FEED_BUSINESS_COLUMNS };
    const showroomScope = { ...scope, columns: FEED_SHOWROOM_COLUMNS };
    // Nearest first picks its candidates by distance in SQL, with the same
    // privacy distance the sort below uses, so a near business is found
    // however many newer ones exist (audit NB-014: it used to look only at
    // the newest 300). Newest first takes the newest of each kind.
    const [businessRows, siteRows] = sort === 'nearest'
      ? await Promise.all([
        listNearestRecords<Record<string, unknown>>('businesses', { lat, lon }, { limit: POOL_SIZE, maxKm: radiusKm, ...businessScope }),
        listNearestRecords<Record<string, unknown>>('showrooms', { lat, lon }, { filter: { status: 'published' }, limit: POOL_SIZE, maxKm: radiusKm, ...showroomScope }),
      ])
      : await Promise.all([
        listRecords<Record<string, unknown>>('businesses', { sort: '-created_at', limit: POOL_SIZE, ...businessScope }),
        listRecords<Record<string, unknown>>('showrooms', { filter: { status: 'published' }, sort: '-created_at', limit: POOL_SIZE, ...showroomScope }),
      ]);
    const showroomRows = await withoutSectionsAbovePlan(siteRows);

    // Exact pins stay on the server: they only feed the distance.
    const pinIds = [...new Set([...businessRows.map((b) => b.id), ...showroomRows.map((s) => s.business_id)].filter(Boolean).map(String))];
    const pins = new Map<string, { lat: number; lon: number; exact: boolean }>();
    if (hasPoint && pinIds.length) {
      const { rows } = await pool.query(
        `SELECT id, latitude, longitude, ('business_address' = ANY(COALESCE(public_contact_fields, '{}'))) AS address_public
         FROM businesses WHERE id = ANY($1::uuid[]) AND latitude IS NOT NULL AND longitude IS NOT NULL`,
        [pinIds],
      );
      for (const r of rows) pins.set(String(r.id), { lat: Number(r.latitude), lon: Number(r.longitude), exact: r.address_public === true });
    }
    // Ratings from verified customers (business_reviews), one query for the page's businesses.
    const ratings = new Map<string, { avg: number; count: number }>();
    if (pinIds.length) {
      const { rows } = await pool.query('SELECT id, average_rating, review_count FROM businesses WHERE id = ANY($1::uuid[]) AND review_count > 0', [pinIds]);
      for (const r of rows) ratings.set(String(r.id), { avg: Number(r.average_rating), count: Number(r.review_count) });
    }
    const distanceOf = (businessId: unknown): number | null => {
      const pin = hasPoint && businessId ? pins.get(String(businessId)) : undefined;
      // Exact only for a public street address; otherwise between grid cells.
      return pin ? privacyDistanceKm({ lat, lon }, pin, pin.exact) : null;
    };

    const showroomKeys = new Map(showroomRows.map((s) => [`${s.owner_id}:${nameKey(s.title)}`, s]));
    // A business whose own site is listed shows as that site, even when the
    // site has another title: a second card would show the business profile's
    // template samples instead of the site the owner keeps up to date.
    const businessesWithSite = new Set(showroomRows.map((s) => s.business_id).filter(Boolean).map(String));
    const items: Item[] = [
      ...showroomRows.map((s) => ({ type: 'showroom' as const, record: s, created: Date.parse(String(s.created_at)), distance: distanceOf(s.business_id), ownerId: String(s.owner_id ?? ''), businessId: String(s.business_id ?? '') })),
      ...businessRows
        .filter((b) => !businessesWithSite.has(String(b.id)) && !showroomKeys.has(`${b.owner_id}:${nameKey(b.business_name)}`))
        .map((b) => ({ type: 'business' as const, record: b, created: Date.parse(String(b.created_at)), distance: distanceOf(b.id), ownerId: String(b.owner_id ?? ''), businessId: String(b.id ?? '') })),
    ];
    // Within the chosen distance: businesses without a pin have no distance, so they drop out.
    const inRange = radiusKm === null ? items : items.filter((i) => i.distance !== null && i.distance <= radiusKm);
    inRange.sort((a, b) => {
      if (sort === 'nearest') {
        if (a.distance !== null && b.distance !== null && a.distance !== b.distance) return a.distance - b.distance;
        if (a.distance !== null && b.distance === null) return -1;
        if (a.distance === null && b.distance !== null) return 1;
      }
      return (b.created || 0) - (a.created || 0);
    });
    const page = inRange.slice(offset, offset + limit);

    const ownerIds = [...new Set(page.map((i) => i.ownerId).filter(Boolean))];
    const owners: Record<string, Record<string, unknown>> = {};
    const relationship: Record<string, 'friend' | 'following'> = {};
    if (ownerIds.length) {
      const { rows } = await pool.query(
        `SELECT DISTINCT ON (up.user_id) up.user_id, up.display_name, up.avatar_url, up.is_verified, up.ticker_text, up.ticker_type, u.is_seed
         FROM user_profiles up JOIN users u ON u.id = up.user_id
         WHERE up.user_id = ANY($1::uuid[]) ORDER BY up.user_id, up.created_at`,
        [ownerIds],
      );
      for (const r of rows) {
        owners[String(r.user_id)] = {
          display_name: r.display_name ?? null,
          avatar_url: Array.isArray(r.avatar_url) ? (r.avatar_url[0] ?? null) : r.avatar_url ?? null,
          is_verified: r.is_verified === true,
          is_seed: r.is_seed === true,
          ticker_text: r.ticker_text || null,
          ticker_type: r.ticker_type || null,
        };
      }
      if (viewerId) {
        const { rows: rel } = await pool.query(
          `SELECT o.id::text AS owner_id,
                  EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followed_id = o.id) AS i_follow,
                  EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = o.id AND f.followed_id = $1) AS follows_me
           FROM unnest($2::uuid[]) AS o(id)`,
          [viewerId, ownerIds],
        );
        for (const r of rel) {
          if (r.owner_id === viewerId) continue;
          if (r.i_follow && r.follows_me) relationship[r.owner_id] = 'friend';
          else if (r.i_follow) relationship[r.owner_id] = 'following';
        }
      }
    }

    const canSeeAll = (ownerId: string) => !!req.user && (req.user.id === ownerId || isAdminWithMfa(req.user));
    res.set('Cache-Control', 'private, no-store');
    res.json({
      items: page.map((i) => ({
        type: i.type,
        // Sections trimmed to what the card draws (lib/feedSections.ts).
        record: i.type === 'business'
          ? { ...redactContactFields(i.record, canSeeAll(i.ownerId)), business_sections: feedCardSections(i.record.business_sections, null) }
          : { ...i.record, sections: feedCardSections(i.record.sections, { mode: i.record.spotlight_mode, chosen: i.record.spotlight_section_ids }) },
        distance_km: roundedDistanceKm(i.distance),
        relationship: relationship[i.ownerId] ?? null,
        rating_avg: ratings.get(i.businessId)?.avg ?? null,
        rating_count: ratings.get(i.businessId)?.count ?? 0,
      })),
      owners,
      next_offset: offset + limit < inRange.length ? offset + limit : null,
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Business feed failed');
    res.status(500).json({ error: 'Failed to load the business feed' });
  }
});

module.exports = router;
