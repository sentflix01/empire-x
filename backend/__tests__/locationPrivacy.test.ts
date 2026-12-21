import {
  coarseCoordinate, roundedDistanceKm, protectCoordinates, isAddressPublic, locationFieldError,
  snapToGrid, clampRadiusKm, gridDistanceKm, haversineKm, privacyDistanceKm, MIN_RADIUS_KM, RADIUS_STEP_KM,
  canSeeLiveLocation,
} from '../lib/locationPrivacy';
import { redactContactFields } from '../lib/contactPrivacy';

describe('location privacy', () => {
  it('rounds coordinates to about 1 km', () => {
    expect(coarseCoordinate(9.0192345)).toBe(9.02);
    expect(coarseCoordinate('38.7525')).toBe(38.75);
    expect(coarseCoordinate(null)).toBeNull();
    expect(coarseCoordinate('x')).toBeNull();
  });

  it('rounds distances up to 0.5 km steps with a 0.5 km floor', () => {
    expect(roundedDistanceKm(0.12)).toBe(0.5);
    expect(roundedDistanceKm(1.6)).toBe(2);
    expect(roundedDistanceKm('1.4')).toBe(1.5);
    expect(roundedDistanceKm(1.8)).toBe(2);
    expect(roundedDistanceKm(999)).toBeNull();
    expect(roundedDistanceKm(null)).toBeNull();
  });

  it('keeps the exact pin only when allowed', () => {
    const row = { id: 'b', latitude: '9.0192345', longitude: '38.7525111' };
    expect(protectCoordinates(row, true)).toBe(row);
    expect(protectCoordinates(row, false)).toEqual({ id: 'b', latitude: 9.02, longitude: 38.75 });
    expect(protectCoordinates({ id: 'x' }, false)).toEqual({ id: 'x' });
  });

  it('treats the address as private unless the owner chose it', () => {
    expect(isAddressPublic({ public_contact_fields: ['business_address'] })).toBe(true);
    expect(isAddressPublic({ public_contact_fields: ['business_contact_phone'] })).toBe(false);
    expect(isAddressPublic({})).toBe(false);
  });

  it('hides the exact pin with a private address (redactContactFields)', () => {
    const biz = { owner_id: 'o', business_address: 'Bole Rd 12', latitude: 9.0192345, longitude: 38.7525111, public_contact_fields: ['business_contact_phone'] };
    const forOthers = redactContactFields(biz, false);
    expect(forOthers.business_address).toBeNull();
    expect(forOthers.latitude).toBe(9.02);
    expect(forOthers.longitude).toBe(38.75);
    const publicBiz = redactContactFields({ ...biz, public_contact_fields: ['business_address'] }, false);
    expect(publicBiz.latitude).toBe(9.0192345);
    expect(redactContactFields(biz, true).latitude).toBe(9.0192345);
  });

  it('validates an owner pin', () => {
    const ok: Record<string, unknown> = { latitude: '9.01923451', longitude: 38.75 };
    expect(locationFieldError(ok)).toBeNull();
    expect(ok.latitude).toBe(9.0192345);
    expect(locationFieldError({ latitude: 9 })).toMatch(/together/);
    expect(locationFieldError({ latitude: 91, longitude: 0 })).toMatch(/between/);
    expect(locationFieldError({ latitude: null, longitude: null })).toBeNull();
    expect(locationFieldError({ business_name: 'x' })).toBeNull();
  });
});

describe('location grid (DECISIONS 2026-12-09 decision 4, NB-006)', () => {
  it('snaps coordinates to the 0.01 degree grid like Postgres ROUND(numeric, 2)', () => {
    expect(snapToGrid(9.0192345)).toBe(9.02);
    expect(snapToGrid('9.0050000')).toBe(9.01); // half rounds away from zero, as NUMERIC does
    expect(snapToGrid(-54.4027)).toBe(-54.4);
    expect(snapToGrid(-0.005)).toBe(-0.01);
    expect(snapToGrid(-0.004)).toBe(0);
    expect(snapToGrid('-3.35')).toBe(-3.35);
    expect(snapToGrid('')).toBeNull();
    expect(snapToGrid('abc')).toBeNull();
  });

  it('keeps coarseCoordinate on the same grid', () => {
    expect(coarseCoordinate(-54.4027)).toBe(snapToGrid(-54.4027));
  });

  it('clamps the radius to at least 1 km in 0.5 km steps, up to the maximum', () => {
    expect(clampRadiusKm(0.01, 100)).toBe(MIN_RADIUS_KM);
    expect(clampRadiusKm('0.74', 100)).toBe(1);
    expect(clampRadiusKm(1.2, 100)).toBe(1);
    expect(clampRadiusKm(1.3, 100)).toBe(1.5);
    expect(clampRadiusKm(2.75, 100)).toBe(3);
    expect(clampRadiusKm(10, 100)).toBe(10);
    expect(clampRadiusKm(500, 100)).toBe(100);
    expect(RADIUS_STEP_KM).toBe(0.5);
    for (const bad of [0, -1, 'x', '', null, undefined, Infinity, NaN]) expect(clampRadiusKm(bad, 100)).toBeNull();
  });

  it('measures between grid cells, exact only when allowed', () => {
    const viewer = { lat: 9.0123, lon: 38.7456 };
    const target = { lat: 9.0349, lon: 38.7456 };
    expect(gridDistanceKm(viewer, target)).toBeCloseTo(haversineKm({ lat: 9.01, lon: 38.75 }, { lat: 9.03, lon: 38.75 }), 9);
    expect(privacyDistanceKm(viewer, target, true)).toBeCloseTo(haversineKm(viewer, target), 9);
    expect(privacyDistanceKm(viewer, target, false)).toBe(gridDistanceKm(viewer, target));
    // Same cell: distance 0, shown as "< 0.5 km".
    expect(gridDistanceKm({ lat: 9.0051, lon: 38.7451 }, { lat: 9.0149, lon: 38.7549 })).toBe(0);
  });

  /**
   * Trilateration regression: what a prober observes about a person (in or
   * out of the radius, and the distance shown) must be the same for every
   * position inside the person's grid cell, from any probe point and radius.
   * Then three (or any number of) probe positions cannot narrow the person
   * below the cell.
   */
  it('lets no set of probe positions narrow a person below the grid cell', () => {
    // Four positions at the corners of one cell (9.01, 38.75), up to ~1.5 km apart.
    const victims = [
      { lat: 9.00501, lon: 38.74501 },
      { lat: 9.01499, lon: 38.75499 },
      { lat: 9.00501, lon: 38.75499 },
      { lat: 9.01499, lon: 38.74501 },
    ];
    const observe = (probe: { lat: number; lon: number }, victim: { lat: number; lon: number }, radius: number) => {
      const km = gridDistanceKm(probe, victim);
      return km <= radius ? roundedDistanceKm(km) : 'out';
    };
    // Three classic trilateration probes around the cell, plus a 50 m sweep
    // across 3 km in both directions (where a "flip point" would show).
    const probes = [
      { lat: 9.0, lon: 38.74 },
      { lat: 9.02, lon: 38.76 },
      { lat: 9.03, lon: 38.73 },
    ];
    for (let i = 0; i <= 60; i += 1) {
      probes.push({ lat: 8.995 + i * 0.00045, lon: 38.75 });
      probes.push({ lat: 9.01, lon: 38.735 + i * 0.00045 });
    }
    for (const probe of probes) {
      for (const radius of [1, 1.5, 2, 2.5, 3]) {
        const seen = new Set(victims.map((v) => JSON.stringify(observe(probe, v, radius))));
        expect(seen.size).toBe(1);
      }
    }
  });

  it('shows a live location only where the business itself may be seen (NB-207)', () => {
    const base = { ownerId: 'o', hiddenFromPublic: false, visibility: 'public' as const };
    expect(canSeeLiveLocation(null, { id: 'u' })).toBe(false);
    expect(canSeeLiveLocation(base, null)).toBe(true);
    expect(canSeeLiveLocation({ ...base, visibility: 'private' }, null)).toBe(false);
    expect(canSeeLiveLocation({ ...base, visibility: 'private' }, { id: 'u' })).toBe(true);
    expect(canSeeLiveLocation({ ...base, hiddenFromPublic: true }, { id: 'u' })).toBe(false);
    expect(canSeeLiveLocation({ ...base, hiddenFromPublic: true }, { id: 'o' })).toBe(true);
    expect(canSeeLiveLocation({ ...base, hiddenFromPublic: true }, { id: 'a', role: 'admin' })).toBe(true);
  });

  it('answers two probe centres 200 m apart in the same cell identically', () => {
    const person = { lat: 9.0213, lon: 38.7614 };
    const a = gridDistanceKm({ lat: 9.0101, lon: 38.7491 }, person);
    const b = gridDistanceKm({ lat: 9.0119, lon: 38.7491 }, person); // ~200 m north
    expect(a).toBe(b);
  });
});

// NB-513: the box only narrows what is read; it must hold every point the
// distance filter could keep, for grid distances and exact ones.
describe('boundingBox', () => {
  const { boundingBox, boundingBoxSql, gridDistanceKm, haversineKm, snapPoint } = jest.requireActual('../lib/locationPrivacy');
  const inside = (box: { minLat: number; maxLat: number; minLon: number | null; maxLon: number | null }, p: { lat: number; lon: number }) =>
    p.lat >= box.minLat && p.lat <= box.maxLat && (box.minLon === null || (p.lon >= box.minLon && p.lon <= box.maxLon!));

  it('holds every point within the radius by grid or exact distance', () => {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const centre of [{ lat: 9.03, lon: 38.74 }, { lat: -33.9, lon: 18.42 }, { lat: 60.2, lon: 24.9 }, { lat: 0.004, lon: -0.004 }]) {
      for (const radius of [1, 2.5, 10, 100]) {
        const viewer = centre;
        const box = boundingBox(snapPoint(viewer), radius);
        for (let i = 0; i < 400; i++) {
          const d = (radius * 1.6) / 111;
          const p = { lat: centre.lat + (rand() * 2 - 1) * d * 1.2, lon: centre.lon + (rand() * 2 - 1) * d * 2.5 };
          if (gridDistanceKm(viewer, p) <= radius || haversineKm(viewer, p) <= radius) expect(inside(box, p)).toBe(true);
        }
      }
    }
  });

  it('leaves longitude open near the poles and across the antimeridian', () => {
    expect(boundingBox({ lat: 88.9, lon: 10 }, 50).minLon).toBeNull();
    expect(boundingBox({ lat: 10, lon: 179.95 }, 20).minLon).toBeNull();
    expect(boundingBox({ lat: 9, lon: 38 }, 10).minLon).not.toBeNull();
  });

  it('writes plain range conditions and refuses non-numbers', () => {
    expect(boundingBoxSql('latitude', 'longitude', { minLat: 1, maxLat: 2, minLon: 3, maxLon: 4 }))
      .toBe('latitude BETWEEN 1.000000 AND 2.000000 AND longitude BETWEEN 3.000000 AND 4.000000');
    expect(boundingBoxSql('up.latitude', 'up.longitude', { minLat: 1, maxLat: 2, minLon: null, maxLon: null })).toBe('up.latitude BETWEEN 1.000000 AND 2.000000');
    expect(() => boundingBoxSql('latitude', 'longitude', { minLat: NaN, maxLat: 2, minLon: null, maxLon: null })).toThrow();
  });
});
