'use strict';

/**
 * A person's own location (DECISIONS 2026-12-31 "Personal location") against a real Postgres:
 * private by default, then friends only or picked friends only, never strangers; rounded before it is saved; gone
 * when sharing is turned off, after 24 hours, or when two people stop being friends; and separate from businesses.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { blockPerson, toggleFollow } = require('../../lib/follows');
const { purgeOldPositions } = require('../../lib/locationSharing');
const { exportAccountData } = require('../../lib/accountData');

const HERE = { lat: -54.4051, lon: 3.3549 }; // far from any seeded data; the grid cell is -54.41, 3.35
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const row = async (user) => (await pool.query('SELECT * FROM location_sharing WHERE user_id=$1', [user.id])).rows[0];
const befriend = (a, b) => pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2),($2,$1) ON CONFLICT DO NOTHING', [a.id, b.id]);

let app; let me; let friend; let other; let fan; let stranger; let shop;
const all = () => [me, friend, other, fan, stranger].filter(Boolean);

const share = (audience, friends) => request(app).put('/api/location-sharing').set(auth(me)).send({ audience, ...(friends ? { friend_ids: friends.map((f) => f.id) } : {}) });
const locate = (at = HERE) => request(app).put('/api/location-sharing/position').set(auth(me)).send(at);
const nearby = async (viewer) => {
  const req = request(app).get(`/api/maps/nearby?lat=${HERE.lat}&lon=${HERE.lon}&radius=5&limit=200`);
  return (await (viewer ? req.set(auth(viewer)) : req).expect(200)).body;
};
/** Both ways a friend can read a place must agree. */
const seenBy = async (viewer) => {
  const onMap = ((await nearby(viewer)).people ?? []).find((p) => p.user_id === me.id);
  const list = (await request(app).get('/api/location-sharing/friends').set(auth(viewer)).expect(200)).body;
  expect(list.some((p) => p.user_id === me.id)).toBe(Boolean(onMap));
  return onMap;
};
const whoSees = async () => {
  const out = [];
  for (const [name, user] of Object.entries({ friend, other, fan, stranger })) if (await seenBy(user)) out.push(name);
  return out;
};

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use('/api/maps', require('../../routes/maps'));
  app.use('/api/location-sharing', require('../../routes/locationSharing'));
  app.use('/api/profiles', require('../../routes/profiles'));
});
beforeEach(async () => {
  [me, friend, other, fan, stranger] = await Promise.all(Array.from({ length: 5 }, () => createUser()));
  await befriend(me, friend);
  await befriend(me, other);
  await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2)', [fan.id, me.id]); // follows me; I don't follow back
});
afterEach(async () => { for (const user of all()) await deleteUser(user.id); shop = null; });
afterAll(async () => { await require('../../db/pool').closeAllPools(); await pool.end(); });

it('is private until the person turns it on, and a position alone never turns it on', async () => {
  const res = await request(app).get('/api/location-sharing').set(auth(me)).expect(200);
  expect(res.body).toMatchObject({ audience: 'private', located_at: null });
  expect(res.headers['cache-control']).toContain('no-store');
  expect(res.body.friends.map((f) => f.user_id).sort()).toEqual([friend.id, other.id].sort()); // not the fan
  expect((await locate()).status).toBe(409);
  expect(await row(me)).toBeUndefined();
  expect(await whoSees()).toEqual([]);
  await request(app).get('/api/location-sharing').expect(401);
});

it('friends only: every friend, no follower or stranger, and never a guest', async () => {
  await share('friends').expect(200);
  await locate().expect(204);
  expect(await whoSees()).toEqual(['friend', 'other']);
  expect(await nearby(null)).not.toHaveProperty('people');
  expect(await seenBy(me)).toBeUndefined();
});

it('selected friends only: just the picked ones, who must be friends', async () => {
  expect((await share('selected')).body.code).toBe('none_selected');
  expect((await share('selected', [])).body.code).toBe('none_selected');
  expect((await share('selected', [friend, fan])).body.code).toBe('not_friends');
  expect((await share('selected', [stranger])).body.code).toBe('not_friends');
  expect(await row(me)).toBeUndefined(); // a refused change saves nothing
  const { body } = await share('selected', [friend]).expect(200);
  expect(body.friends.filter((f) => f.selected).map((f) => f.user_id)).toEqual([friend.id]);
  await locate().expect(204);
  expect(await whoSees()).toEqual(['friend']);
  await share('selected', [other]).expect(200);
  expect(await whoSees()).toEqual(['other']);
});

it('saves and shows only the ~1 km cell, never the exact place', async () => {
  await share('friends').expect(200);
  await locate().expect(204);
  expect(await row(me)).toMatchObject({ latitude: '-54.41', longitude: '3.35' });
  expect(await seenBy(friend)).toMatchObject({ latitude: -54.41, longitude: 3.35, distance_km: 0.5, distance_approx: true });
  for (const bad of [{ lat: 91, lon: 0 }, { lat: 0, lon: 181 }, { lat: '9', lon: 38 }, { lat: 9 }, {}]) await locate(bad).expect(422);
});

it('turning it off erases the position at once and keeps the picks for next time', async () => {
  await share('selected', [friend]).expect(200);
  await locate().expect(204);
  await share('private').expect(200);
  expect(await row(me)).toMatchObject({ audience: 'private', latitude: null, longitude: null, located_at: null });
  expect(await whoSees()).toEqual([]);
  await locate().expect(409); // a phone that still tries
  const { body } = await share('selected').expect(200);
  expect(body).toMatchObject({ located_at: null });
  expect(body.friends.filter((f) => f.selected).map((f) => f.user_id)).toEqual([friend.id]);
});

it('is hidden after 24 hours without an update, then erased', async () => {
  await share('friends').expect(200);
  await locate().expect(204);
  await pool.query(`UPDATE location_sharing SET located_at = NOW() - INTERVAL '25 hours' WHERE user_id=$1`, [me.id]);
  expect(await whoSees()).toEqual([]);
  await purgeOldPositions();
  expect(await row(me)).toMatchObject({ audience: 'friends', latitude: null, located_at: null });
});

it.each([
  ['I unfollow them', () => toggleFollow(me.id, friend.id)],
  ['they unfollow me', () => toggleFollow(friend.id, me.id)],
  ['I block them', () => blockPerson(me.id, friend.id)],
  ['they block me', () => blockPerson(friend.id, me.id)],
])('stops at once when %s, and becoming friends again does not bring it back', async (_name, end) => {
  await share('selected', [friend, other]).expect(200);
  await locate().expect(204);
  await end();
  expect(await whoSees()).toEqual(['other']);
  await pool.query('DELETE FROM blocks WHERE blocker_id = ANY($1) AND blocked_id = ANY($1)', [[me.id, friend.id]]);
  await befriend(me, friend);
  expect(await whoSees()).toEqual(['other']);
});

it('shows nobody a suspended person', async () => {
  await share('friends').expect(200);
  await locate().expect(204);
  await pool.query('UPDATE users SET is_banned = TRUE WHERE id=$1', [me.id]);
  expect(await whoSees()).toEqual([]);
});

it('keeps the person and their business apart, even at the same address', async () => {
  shop = await createPublicBusiness(me.id);
  await pool.query('UPDATE businesses SET latitude=$2, longitude=$3 WHERE id=$1', [shop.businessId, HERE.lat, HERE.lon]);
  const shopSeen = async (viewer) => ((await nearby(viewer)).businesses ?? []).some((b) => b.id === shop.businessId);
  // Person private, business shown.
  expect([await shopSeen(stranger), await whoSees()]).toEqual([true, []]);
  // Person shown to one friend, business hidden: the friend's pin says nothing about the business.
  await share('selected', [friend]).expect(200);
  await locate().expect(204);
  await pool.query('UPDATE businesses SET latitude=NULL, longitude=NULL WHERE id=$1', [shop.businessId]);
  expect([await shopSeen(friend), await whoSees()]).toEqual([false, ['friend']]);
  expect(Object.keys(await seenBy(friend)).filter((k) => /business/.test(k))).toEqual([]);
  // Moving the business leaves the person where they are, and turning the person off leaves the business.
  await pool.query('UPDATE businesses SET latitude=$2, longitude=$3 WHERE id=$1', [shop.businessId, HERE.lat + 0.02, HERE.lon]);
  expect(await row(me)).toMatchObject({ latitude: '-54.41' });
  await share('private').expect(200);
  expect(await shopSeen(stranger)).toBe(true);
});

it('the old profile fields no longer place anyone', async () => {
  await pool.query('UPDATE user_profiles SET latitude=$2, longitude=$3 WHERE user_id=$1', [me.id, HERE.lat, HERE.lon]);
  expect(await whoSees()).toEqual([]);
  await request(app).put('/api/profiles/me/upsert').set(auth(me)).send({ display_name: 'Me', latitude: 1, longitude: 1 }).expect(200);
  const { rows: [profile] } = await pool.query('SELECT latitude FROM user_profiles WHERE user_id=$1', [me.id]);
  expect(Number(profile.latitude)).toBeCloseTo(HERE.lat);
});

it('is in the data download', async () => {
  await share('selected', [friend]).expect(200);
  await locate().expect(204);
  const data = JSON.stringify(await exportAccountData(me.id));
  expect(data).toContain('location_sharing');
  expect(data).toContain('-54.41');
});
