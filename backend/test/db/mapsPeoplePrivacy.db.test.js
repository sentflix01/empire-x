'use strict';

/**
 * People on the map (GET /api/maps/nearby, people branch) never come back with
 * exact coordinates: a place rounded to about 1 km and a distance rounded up to
 * 0.5 km, and only to friends they share it with (DECISIONS.md 2026-12-31,
 * which replaced the 2026-11-12 rule). Anyone blocked either way is left out.
 * Real Postgres. The choices themselves: locationSharing.db.test.js.
 */
const request = require('supertest');
const express = require('express');
const { setSharing, savePosition } = require('../../lib/locationSharing');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/maps', require('../../routes/maps'));
  return app;
}

// Coordinates far from any seeded data so other rows cannot crowd these out.
const ORIGIN = { lat: -54.4, lon: 3.35 };
const NEAR = { lat: '-54.4027000', lon: '3.3500000' }; // ~0.30 km
const FAR = { lat: '-54.4200000', lon: '3.3500000' }; // ~2.22 km

/** Shares this person's place with everyone who is their friend. */
async function placeAt(userId, { lat, lon }) {
  await setSharing(userId, 'friends');
  await savePosition(userId, Number(lat), Number(lon));
}

const befriend = (a, b) => pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2),($2,$1)', [a.id, b.id]);

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const nearbyPeople = () => `/api/maps/nearby?lat=${ORIGIN.lat}&lon=${ORIGIN.lon}&type=people&radius=10&limit=200`;

let app; let viewer; let near; let far; let stranger; let blockedByViewer; let blockingViewer;

beforeAll(async () => {
  app = buildApp();
  [viewer, near, far, stranger, blockedByViewer, blockingViewer] = await Promise.all(
    Array.from({ length: 6 }, () => createUser()),
  );
  await placeAt(viewer.id, NEAR);
  await placeAt(near.id, NEAR);
  await placeAt(far.id, FAR);
  await placeAt(stranger.id, NEAR);
  await placeAt(blockedByViewer.id, NEAR);
  await placeAt(blockingViewer.id, NEAR);
  for (const person of [near, far, blockedByViewer, blockingViewer]) await befriend(viewer, person);
  await befriend(near, blockedByViewer);
  await befriend(near, blockingViewer);
  await pool.query(
    'INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2), ($3, $1)',
    [viewer.id, blockedByViewer.id, blockingViewer.id],
  );
});

afterAll(async () => {
  // blocks rows cascade with their users.
  for (const user of [viewer, near, far, stranger, blockedByViewer, blockingViewer]) {
    if (user) await deleteUser(user.id);
  }
  // Close this suite's connections so the whole run stays under Postgres's
  // client limit (every suite gets its own pools under Jest).
  await require('../../db/pool').closeAllPools();
  await pool.end();
});

describe('people on the nearby map', () => {
  it('returns a rounded place and distance, never the exact coordinates', async () => {
    const res = await request(app).get(nearbyPeople()).set(auth(viewer));
    expect(res.status).toBe(200);
    const byId = new Map(res.body.people.map((p) => [p.user_id, p]));

    expect(byId.get(near.id)).toMatchObject({ distance_km: 0.5, distance_approx: true });
    expect(byId.get(far.id)).toMatchObject({ distance_km: 2.5, distance_approx: true });

    for (const person of res.body.people) {
      expect(Number(person.latitude.toFixed(2))).toBe(person.latitude);
      expect(Number(person.longitude.toFixed(2))).toBe(person.longitude);
      expect(Number.isInteger(person.distance_km * 2)).toBe(true);
    }
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('54.4027');
  });

  it('leaves out people who are not friends, both block directions and the viewer', async () => {
    const res = await request(app).get(nearbyPeople()).set(auth(viewer));
    expect(res.status).toBe(200);
    const ids = res.body.people.map((p) => p.user_id);
    expect(ids).toEqual(expect.arrayContaining([near.id, far.id]));
    expect(ids).not.toContain(stranger.id);
    expect(ids).not.toContain(blockedByViewer.id);
    expect(ids).not.toContain(blockingViewer.id);
    expect(ids).not.toContain(viewer.id);
  });

  it('still shows the blocked people to a friend uninvolved in the block', async () => {
    const res = await request(app).get(nearbyPeople()).set(auth(near));
    const ids = res.body.people.map((p) => p.user_id);
    expect(ids).toEqual(expect.arrayContaining([blockedByViewer.id, blockingViewer.id]));
    expect(ids).not.toContain(stranger.id);
  });

  it('returns no people to guests', async () => {
    const res = await request(app).get(nearbyPeople());
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('people');
  });
});
