/**
 * lib/locationPrivacy.ts — How precisely a place's location leaves the server.
 *
 * A business's exact map pin is shown to other people only when its owner
 * made the address public (public_contact_fields includes business_address).
 * Otherwise viewers get coordinates rounded to about 1 km (enough to place a
 * pin in the right neighbourhood) and distances rounded to 0.5 km. Owners and
 * admins always see the exact pin. See project-brain/DECISIONS.md
 * ("Business location: exact pin only when the address is public") and
 * docs/decisions/platform-model-decisions.md §2.3.
 *
 * People never get coordinates at all, only a distance from
 * roundedDistanceKm (project-brain/DECISIONS.md 2026-11-12).
 *
 * Distances themselves are computed between grid cells (DECISIONS.md
 * 2026-12-09, decision 4; NB-006): the viewer's point and the target's point
 * are both snapped to a ~1 km grid BEFORE any distance, radius filter or
 * nearest-first sort, so repeating a query from chosen points (trilateration)
 * cannot place a person, a product or a hidden-address business more
 * precisely than its grid cell. Only a business whose owner made the street
 * address public keeps the exact distance (it already shows the exact pin).
 * The radius is at least 1 km, in 0.5 km steps (clampRadiusKm). No random
 * jitter: the answer is a deterministic function of the two cells.
 */
import { isAdminWithMfa } from './adminMfa';

/**
 * Two decimal places of a degree: cells about 1.1 km tall (latitude) and
 * about 1.1 km wide at Ethiopia's latitudes (narrower towards the poles).
 */
export const GRID_DECIMALS = 2;

/**
 * Snaps one coordinate to the grid: the centre value of its cell, rounded
 * half away from zero so it matches Postgres ROUND(numeric, 2) used by
 * snappedCoordinateSql. Accepts numbers or numeric strings (SQL NUMERIC).
 */
export function snapToGrid(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** GRID_DECIMALS;
  // toFixed first so 9.005 (held as 9.00499999… in a double) rounds like NUMERIC does.
  const snapped = Math.round(Number((Math.abs(n) * f).toFixed(6))) / f;
  return n < 0 && snapped !== 0 ? -snapped : snapped;
}

/** Coordinates rounded to about 1 km for display: the same grid as distances. */
export function coarseCoordinate(value: unknown): number | null {
  return snapToGrid(value);
}

export interface GeoPoint { lat: number; lon: number }

/** The cell centre of a point. */
export function snapPoint(point: GeoPoint): GeoPoint {
  return { lat: snapToGrid(point.lat) ?? NaN, lon: snapToGrid(point.lon) ?? NaN };
}

/** Great-circle distance in km between two exact points. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Half a grid cell plus a margin, in degrees: how far a pin can move when snapped. */
const SNAP_PAD_DEG = 0.011;
/** Kilometres per degree of latitude, rounded down so the box is never too small. */
const KM_PER_DEG = 111.0;

export interface GeoBox { minLat: number; maxLat: number; minLon: number | null; maxLon: number | null }

/**
 * A latitude/longitude box around `centre` that holds every point whose
 * grid-cell distance or exact distance to it can be at most `radiusKm`
 * (audit NB-513). It only narrows what the database reads before the
 * distance filter runs, so it is padded by more than a grid cell and never
 * changes which rows are returned (NB-006). Longitude is left open (null)
 * near the poles and across the antimeridian.
 */
export function boundingBox(centre: GeoPoint, radiusKm: number): GeoBox {
  const latDelta = radiusKm / KM_PER_DEG + SNAP_PAD_DEG;
  const minLat = Math.max(-90, centre.lat - latDelta);
  const maxLat = Math.min(90, centre.lat + latDelta);
  const widest = Math.max(Math.abs(minLat), Math.abs(maxLat));
  if (widest >= 89) return { minLat, maxLat, minLon: null, maxLon: null };
  const lonDelta = radiusKm / (KM_PER_DEG * Math.cos((widest * Math.PI) / 180)) + SNAP_PAD_DEG;
  const minLon = centre.lon - lonDelta;
  const maxLon = centre.lon + lonDelta;
  if (lonDelta >= 180 || minLon < -180 || maxLon > 180) return { minLat, maxLat, minLon: null, maxLon: null };
  return { minLat, maxLat, minLon, maxLon };
}

/** SQL for `boundingBox`: plain range conditions an index on (latitude, longitude) can use. Numbers only. */
export function boundingBoxSql(latColumn: string, lonColumn: string, box: GeoBox): string {
  const n = (v: number) => {
    if (!Number.isFinite(v)) throw new Error('boundingBoxSql: not a finite number');
    return v.toFixed(6);
  };
  const lat = `${latColumn} BETWEEN ${n(box.minLat)} AND ${n(box.maxLat)}`;
  return box.minLon === null || box.maxLon === null ? lat : `${lat} AND ${lonColumn} BETWEEN ${n(box.minLon)} AND ${n(box.maxLon)}`;
}

/** Distance between the two grid cells: what every people/product/hidden-business filter and sort uses. */
export function gridDistanceKm(viewer: GeoPoint, target: GeoPoint): number {
  return haversineKm(snapPoint(viewer), snapPoint(target));
}

/**
 * The distance a filter or sort may use: exact only when the target's exact
 * pin may be shown (a business with a public street address), otherwise
 * between grid cells.
 */
export function privacyDistanceKm(viewer: GeoPoint, target: GeoPoint, exactAllowed: boolean): number {
  return exactAllowed ? haversineKm(viewer, target) : gridDistanceKm(viewer, target);
}

/** The smallest radius a location filter uses, and its step. */
export const MIN_RADIUS_KM = 1;
export const RADIUS_STEP_KM = 0.5;

/**
 * Normalises a requested radius: to the nearest 0.5 km step, at least 1 km
 * and at most maxKm. Smaller values are clamped up, not rejected, so a client
 * asking for 0.01 km gets 1 km. Returns null for a missing, non-finite or
 * non-positive value (the caller decides between a default and a 400).
 */
export function clampRadiusKm(raw: unknown, maxKm: number): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  const stepped = Math.round(n / RADIUS_STEP_KM) * RADIUS_STEP_KM;
  return Math.min(maxKm, Math.max(MIN_RADIUS_KM, stepped));
}

/** SQL for a NUMERIC coordinate column snapped to the grid (matches snapToGrid). */
export function snappedCoordinateSql(column: string): string {
  return `ROUND(CAST(${column} AS NUMERIC), ${GRID_DECIMALS})::float8`;
}

/** SQL that is true when the business row (alias) made its street address public. */
export function addressPublicSql(alias: string): string {
  return `('business_address' = ANY(COALESCE(${alias}.public_contact_fields, '{}')))`;
}

/**
 * Who may see or follow a business's live location (routes/locations.ts GET
 * and the socket's join_business_tracking; NB-207): the owner and admins
 * always; nobody else once the business is hidden from the public (lapsed
 * subscription); signed-in viewers for a private business; anyone for a
 * public one. This is the same rule as every other business read
 * (lib/siteVisibility.ts businessViewGate).
 */
export function canSeeLiveLocation(
  access: { ownerId: string; hiddenFromPublic: boolean; visibility: 'public' | 'private' } | null,
  viewer: { id: string; role?: string | null; mfa_enabled?: boolean | null } | null | undefined,
): boolean {
  if (!access) return false;
  if (viewer && (viewer.id === access.ownerId || isAdminWithMfa(viewer))) return true;
  if (access.hiddenFromPublic) return false;
  return access.visibility === 'public' || !!viewer;
}

/** Haversine in SQL between two (lat, lon) expressions, in km. */
export function haversineSql(lat1: string, lon1: string, lat2: string, lon2: string): string {
  return `6371*2*ASIN(SQRT(POWER(SIN(((${lat2}-${lat1})*PI()/180)/2),2)+COS(${lat1}*PI()/180)*COS(${lat2}*PI()/180)*POWER(SIN(((${lon2}-${lon1})*PI()/180)/2),2)))`;
}

/**
 * SQL for privacyDistanceKm between a viewer and a business row (alias), in
 * km, or NULL when the business has no pin: exact when the address is public,
 * otherwise between grid cells. latParam/lonParam hold the viewer's exact
 * point; snappedLatParam/snappedLonParam the viewer's cell (snapPoint), so
 * the SQL order matches the route's own sort (audit NB-014).
 */
export function privacyDistanceSql(alias: string, latParam: string, lonParam: string, snappedLatParam: string, snappedLonParam: string): string {
  return `(CASE WHEN ${alias}.latitude IS NULL OR ${alias}.longitude IS NULL THEN NULL
    WHEN ${addressPublicSql(alias)} THEN ${haversineSql(`${latParam}::float8`, `${lonParam}::float8`, `CAST(${alias}.latitude AS float8)`, `CAST(${alias}.longitude AS float8)`)}
    ELSE ${haversineSql(`${snappedLatParam}::float8`, `${snappedLonParam}::float8`, snappedCoordinateSql(`${alias}.latitude`), snappedCoordinateSql(`${alias}.longitude`))} END)`;
}

/** Distances are reported in buckets of this size, in kilometres. */
export const DISTANCE_BUCKET_KM = 0.5;

/**
 * Rounds an exact distance up to the next 0.5 km bucket, so a value means
 * "within X km" (people and hidden-address businesses alike; see
 * project-brain/DECISIONS.md 2026-11-12). The smallest value is 0.5, which
 * the UI shows as "< 0.5 km". Accepts numbers or numeric strings (SQL
 * NUMERIC). Returns null for a missing, negative or non-finite distance, and
 * for 999 or more, the placeholder routes use for "no pin".
 */
export function roundedDistanceKm(km: unknown): number | null {
  if (km === null || km === undefined || km === '') return null;
  const n = Number(km);
  if (!Number.isFinite(n) || n < 0 || n >= 999) return null;
  return Math.max(DISTANCE_BUCKET_KM, Math.ceil(n / DISTANCE_BUCKET_KM) * DISTANCE_BUCKET_KM);
}

/** Whether the owner chose to show the business address (and so the exact pin). */
export function isAddressPublic(row: Record<string, unknown>): boolean {
  const fields = row.public_contact_fields;
  return Array.isArray(fields) && fields.map(String).includes('business_address');
}

/**
 * Replaces latitude/longitude with coarse values unless the exact pin may be
 * shown. Rows without location columns are returned unchanged.
 */
export function protectCoordinates<T extends Record<string, unknown>>(row: T, exactAllowed: boolean): T {
  if (exactAllowed || !row || !('latitude' in row || 'longitude' in row)) return row;
  const copy: Record<string, unknown> = { ...row };
  if ('latitude' in copy) copy.latitude = coarseCoordinate(copy.latitude);
  if ('longitude' in copy) copy.longitude = coarseCoordinate(copy.longitude);
  return copy as T;
}

/**
 * Validates an owner's pin. Both values must be given together (or both null
 * to clear the pin). Returns an error message, or null when valid; on success
 * the values in `updates` are normalised to numbers or null.
 */
export function locationFieldError(updates: Record<string, unknown>): string | null {
  const hasLat = updates.latitude !== undefined;
  const hasLon = updates.longitude !== undefined;
  if (!hasLat && !hasLon) return null;
  if (hasLat !== hasLon) return 'latitude and longitude must be set together';
  if (updates.latitude === null && updates.longitude === null) return null;
  const lat = Number(updates.latitude);
  const lon = Number(updates.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return 'latitude must be between -90 and 90 and longitude between -180 and 180';
  }
  updates.latitude = Math.round(lat * 1e7) / 1e7;
  updates.longitude = Math.round(lon * 1e7) / 1e7;
  return null;
}
