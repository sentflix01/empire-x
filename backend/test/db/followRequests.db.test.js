'use strict';

/**
 * Follow requests (DECISIONS 2026-12-28 "Follow requests"; QA pass 3, T-22), real Postgres:
 * - following someone whose posts are not for everyone asks them, and gives nothing until they accept;
 * - accept, decline, cancel, ask again, block, and going back to "Everyone";
 * - personal stories follow the same setting; business stories do not.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { exportAccountData } = require('../../lib/accountData');

function buildApp() {
  const app = express();
  app.use(express.json());
  for (const name of ['profiles', 'social', 'messages', 'posts', 'stories', 'suggestions']) app.use(`/api/${name}`, require(`../../routes/${name}`));
  return app;
}
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
let app; const users = [];
const make = async (visibility = 'public') => {
  const u = await createUser(); users.push(u);
  await pool.query('UPDATE user_profiles SET profile_visibility = $2 WHERE user_id = $1', [u.id, visibility]);
  return u;
};
const press = (from, to) => request(app).post(`/api/profiles/follow/${to.id}`).set(auth(from));
const accept = (owner, who) => request(app).post(`/api/social/follow-requests/${who.id}/accept`).set(auth(owner));
const decline = (owner, who) => request(app).delete(`/api/social/follow-requests/${who.id}`).set(auth(owner));
const waiting = async (owner, query = {}) => (await request(app).get('/api/social/follow-requests').query(query).set(auth(owner)).expect(200)).body;
const relation = async (me, other) => (await request(app).get(`/api/social/relationship/${other.id}`).set(auth(me)).expect(200)).body;
const setVisibility = (u, profile_visibility) => request(app).put('/api/social/privacy').set(auth(u)).send({ profile_visibility }).expect(200);
const follows = async (a, b) => (await pool.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [a.id, b.id])).rowCount === 1;
const counts = async (u) => (await pool.query('SELECT follower_count, following_count FROM user_profiles WHERE user_id = $1', [u.id])).rows[0];
/** Notices are written after the answer is sent, so wait for the expected number, then check none follow. */
async function notices(u, type, expected) {
  const read = async () => (await pool.query('SELECT title, link FROM notifications WHERE user_id = $1 AND type = $2 ORDER BY created_at', [u.id, type])).rows;
  for (let i = 0; i < 40 && (await read()).length < expected; i += 1) await new Promise((r) => { setTimeout(r, 25); });
  await new Promise((r) => { setTimeout(r, 60); });
  return read();
}
const story = async (u, businessId = null) => (await pool.query(
  `INSERT INTO stories (user_id, media_url, media_type, business_id, expires_at) VALUES ($1, 'https://example.test/a.jpg', 'image', $2, NOW() + INTERVAL '1 hour') RETURNING id`,
  [u.id, businessId])).rows[0].id;

beforeAll(() => { app = buildApp(); });
afterAll(async () => { for (const u of users) await deleteUser(u.id); });

describe('asking to follow', () => {
  it.each(['followers', 'private'])('a "%s" profile is asked first, and nothing opens until it accepts', async (visibility) => {
    const [owner, fan] = [await make(visibility), await make()];
    const { rows: [post] } = await pool.query(`INSERT INTO posts (author_id, content) VALUES ($1, 'For approved people') RETURNING id`, [owner.id]);
    expect((await press(fan, owner).expect(200)).body).toEqual({ following: false, requested: true });
    expect(await follows(fan, owner)).toBe(false);
    expect(await relation(fan, owner)).toMatchObject({ following: false, requested: true, needs_approval: true });
    await request(app).get(`/api/posts/${post.id}`).set(auth(fan)).expect(404);
    expect(await counts(owner)).toEqual({ follower_count: 0, following_count: 0 });

    const list = await waiting(owner);
    expect(list).toMatchObject({ total: 1, has_more: false });
    expect(list.requests[0]).toMatchObject({ user_id: fan.id, display_name: 'DB Test' });
    expect(await notices(owner, 'friend_request', 1)).toEqual([{ title: 'DB Test asked to follow you', link: '/friends#follow-requests' }]);
    expect((await request(app).get('/api/social/follow-requests/sent').set(auth(fan)).expect(200)).body).toEqual([owner.id]);

    expect((await accept(owner, fan).expect(200)).body).toEqual({ accepted: true });
    expect(await follows(fan, owner)).toBe(true);
    expect((await counts(owner)).follower_count).toBe(1);
    expect((await counts(fan)).following_count).toBe(1);
    expect((await waiting(owner)).total).toBe(0);
    await request(app).get(`/api/posts/${post.id}`).set(auth(fan)).expect(visibility === 'followers' ? 200 : 404);
    expect(await notices(fan, 'connection', 1)).toEqual([{ title: 'DB Test accepted your follow request', link: `/profile/${owner.id}?view=personal` }]);
    // A second tap on Accept changes nothing and tells no one twice.
    await accept(owner, fan).expect(200);
    expect((await counts(owner)).follower_count).toBe(1);
    expect(await notices(fan, 'connection', 1)).toHaveLength(1);
  });

  it('a public profile is followed at once, as before', async () => {
    const [owner, fan] = [await make(), await make()];
    expect((await press(fan, owner)).body).toEqual({ following: true, requested: false });
    expect(await relation(fan, owner)).toMatchObject({ following: true, requested: false, needs_approval: false });
    expect((await press(fan, owner)).body).toEqual({ following: false, requested: false });
    expect(await counts(owner)).toEqual({ follower_count: 0, following_count: 0 });
  });

  it('a business profile left on "Everyone" does not open a personal one', async () => {
    const [owner, fan] = [await make('followers'), await make()];
    await pool.query(`INSERT INTO user_profiles (user_id, display_name, profile_type, created_at) VALUES ($1, 'Shop', 'business', NOW() - INTERVAL '1 day')`, [owner.id]);
    await pool.query(`UPDATE user_profiles SET profile_type = 'personal' WHERE user_id = $1 AND display_name = 'DB Test'`, [owner.id]);
    const { rows: [post] } = await pool.query(`INSERT INTO posts (author_id, content) VALUES ($1, 'x') RETURNING id`, [owner.id]);
    expect((await press(fan, owner)).body.requested).toBe(true);
    await request(app).get(`/api/posts/${post.id}`).set(auth(fan)).expect(404);
  });

  it('someone unknown is 404, and yourself 400', async () => {
    const me = await make();
    await press(me, { id: '00000000-0000-4000-8000-000000000000' }).expect(404);
    await press(me, me).expect(400);
  });

  it('presses at the same moment leave one follow or one request, and right counts', async () => {
    const [open, closed, fan] = [await make(), await make('followers'), await make()];
    const answers = await Promise.all([press(fan, open), press(fan, open), press(fan, open), press(fan, closed), press(fan, closed), press(fan, closed)]);
    expect(answers.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(await follows(fan, open)).toBe(true);
    expect((await counts(open)).follower_count).toBe(1);
    expect((await waiting(closed)).total).toBe(1);
    // Two people following each other at once must not deadlock.
    const [a, b] = [await make(), await make()];
    for (let i = 0; i < 5; i += 1) {
      const both = await Promise.all([press(a, b), press(b, a)]);
      expect(both.map((r) => r.status)).toEqual([200, 200]);
    }
    expect(await counts(a)).toEqual({ follower_count: 1, following_count: 1 });
  });

  it('at most 200 requests wait at once', async () => {
    const [fan, owner] = [await make(), await make('followers')];
    const { rows } = await pool.query(
      `INSERT INTO users (email, full_name, provider, is_verified) SELECT 'dbtest-cap-' || $1 || '-' || n || '@example.test', 'Cap', 'local', TRUE FROM generate_series(1, 200) n RETURNING id`, [fan.id]);
    users.push(...rows);
    await pool.query('INSERT INTO follow_requests (requester_id, owner_id) SELECT $1, x FROM unnest($2::uuid[]) x', [fan.id, rows.map((r) => r.id)]);
    const refused = await press(fan, owner).expect(429);
    expect(refused.body.code).toBe('FOLLOW_REQUEST_LIMIT');
  });
});

describe('answering, cancelling and asking again', () => {
  it('declining is silent; asking again within a week shows the request again without a second notice', async () => {
    const [owner, fan] = [await make('followers'), await make()];
    await press(fan, owner);
    expect(await notices(owner, 'friend_request', 1)).toHaveLength(1);
    expect((await decline(owner, fan).expect(200)).body).toEqual({ accepted: false });
    expect(await relation(fan, owner)).toMatchObject({ requested: false, following: false });
    expect(await notices(fan, 'connection', 0)).toHaveLength(0);
    await decline(owner, fan).expect(404);
    await accept(owner, fan).expect(404); // a declined request cannot be accepted later

    expect((await press(fan, owner)).body.requested).toBe(true);
    expect((await press(fan, owner)).body).toEqual({ following: false, requested: false }); // cancelled
    expect((await waiting(owner)).total).toBe(0);
    await press(fan, owner);
    expect((await waiting(owner)).total).toBe(1);
    expect(await notices(owner, 'friend_request', 1)).toHaveLength(1);

    await press(fan, owner);
    await pool.query(`UPDATE follow_requests SET notified_at = NOW() - INTERVAL '8 days' WHERE requester_id = $1`, [fan.id]);
    await press(fan, owner);
    expect(await notices(owner, 'friend_request', 2)).toHaveLength(2);
  });

  it('only the person asked can answer or see a request', async () => {
    const [owner, fan, stranger] = [await make('followers'), await make(), await make()];
    await press(fan, owner);
    await accept(stranger, fan).expect(404);
    await decline(stranger, fan).expect(404);
    await accept(fan, owner).expect(404); // the person asking cannot accept for the owner
    expect((await waiting(stranger)).requests).toEqual([]);
    expect(await follows(fan, owner)).toBe(false);
    await request(app).get('/api/social/follow-requests').expect(401);
    await request(app).post(`/api/social/follow-requests/${fan.id}/accept`).expect(401);
  });

  it('blocking ends the request both ways, and no new one can be made', async () => {
    for (const path of ['social', 'messages']) {
      const [owner, fan] = [await make('followers'), await make('followers')];
      await press(fan, owner); await press(owner, fan);
      const block = path === 'social' ? request(app).put(`/api/social/block/${fan.id}`) : request(app).post(`/api/messages/block/${fan.id}`);
      await block.set(auth(owner)).expect(200);
      expect((await pool.query('SELECT 1 FROM follow_requests WHERE requester_id = ANY($1)', [[owner.id, fan.id]])).rowCount).toBe(0);
      await press(fan, owner).expect(403);
      await press(owner, fan).expect(403);
      await accept(owner, fan).expect(404);
    }
  });

  it('pages the list, newest first', async () => {
    const owner = await make('followers');
    const fans = [];
    for (let i = 0; i < 3; i += 1) { const f = await make(); fans.push(f.id); await press(f, owner); }
    const first = await waiting(owner, { limit: 2 });
    expect(first).toMatchObject({ total: 3, has_more: true });
    const last = first.requests[1];
    const second = await waiting(owner, { limit: 2, before: last.created_at, before_id: last.id });
    expect(second.has_more).toBe(false);
    expect([...first.requests, ...second.requests].map((r) => r.user_id)).toEqual(fans.reverse());
    await request(app).get('/api/social/follow-requests').query({ before: 'x' }).set(auth(owner)).expect(400);
  });
});

describe('changing the setting', () => {
  it('keeps the followers a person already has', async () => {
    const [owner, old] = [await make(), await make()];
    await press(old, owner);
    await setVisibility(owner, 'followers');
    expect(await follows(old, owner)).toBe(true);
    // Leaving always works; coming back means asking.
    expect((await press(old, owner)).body).toEqual({ following: false, requested: false });
    expect((await press(old, owner)).body.requested).toBe(true);
  });

  it('going back to "Everyone" accepts nobody silently; following directly closes the request', async () => {
    const [owner, one, two] = [await make('followers'), await make(), await make()];
    await press(one, owner); await press(two, owner);
    await setVisibility(owner, 'public');
    expect(await follows(one, owner)).toBe(false);
    expect((await waiting(owner)).total).toBe(2);
    expect((await press(one, owner)).body.following).toBe(true);
    expect((await waiting(owner)).requests.map((r) => r.user_id)).toEqual([two.id]);
    await accept(owner, two).expect(200);
    expect((await counts(owner)).follower_count).toBe(2);
  });
});

describe('stories follow the setting', () => {
  const ids = async (viewer, path) => (await request(app).get(path).set(auth(viewer)).expect(200)).body.map((s) => s.id);
  it('"My followers": approved followers only; "Only me": nobody else; "Everyone": as before', async () => {
    const [owner, fan, stranger] = [await make('followers'), await make(), await make()];
    await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)', [fan.id, owner.id]);
    await press(stranger, owner); // asking is not enough
    const id = await story(owner);
    const sees = async (viewer) => {
      const lists = [await ids(viewer, '/api/stories?kind=personal'), await ids(viewer, `/api/stories/user/${owner.id}`)].map((l) => l.includes(id));
      const calls = [
        await request(app).post(`/api/stories/${id}/view`).set(auth(viewer)),
        await request(app).get(`/api/stories/${id}/comments`).set(auth(viewer)),
        await request(app).post(`/api/stories/${id}/comments`).set(auth(viewer)).send({ content: 'hi' }),
        await request(app).post(`/api/stories/${id}/reactions`).set(auth(viewer)).send({}),
      ].map((r) => r.status < 300);
      const all = [...lists, ...calls];
      expect(new Set(all).size).toBe(1); // every way in agrees
      return all[0];
    };
    expect([await sees(owner), await sees(fan), await sees(stranger)]).toEqual([true, true, false]);
    await setVisibility(owner, 'private');
    expect([await sees(owner), await sees(fan), await sees(stranger)]).toEqual([true, false, false]);
    await setVisibility(owner, 'public');
    expect([await sees(fan), await sees(stranger)]).toEqual([true, true]);
  });

  it('business stories stay open to customers', async () => {
    const [owner, customer] = [await make('private'), await make()];
    const { businessId } = await createPublicBusiness(owner.id);
    const id = await story(owner, businessId);
    expect(await ids(customer, '/api/stories?kind=business')).toContain(id);
    await request(app).post(`/api/stories/${id}/view`).set(auth(customer)).expect(200);
    const guest = await request(app).get('/api/stories?kind=business').expect(200);
    expect(guest.body.map((s) => s.id)).toContain(id);
  });
});

describe('around it', () => {
  it('people I asked leave my suggestions', async () => {
    const [me, friend, owner] = [await make(), await make(), await make('followers')];
    const shared = await make();
    for (const u of [me, owner, friend]) await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)', [u.id, shared.id]);
    const suggested = async () => JSON.stringify((await request(app).get('/api/suggestions/people').set(auth(me)).expect(200)).body);
    expect(await suggested()).toContain(owner.id);
    await press(me, owner);
    expect(await suggested()).not.toContain(owner.id);
  });

  it('the account download holds the requests I made; closed ones go after 30 days, waiting ones stay', async () => {
    const [a, b, fan] = [await make('followers'), await make('followers'), await make()];
    await press(fan, a); await press(fan, b); await decline(b, fan);
    expect((await exportAccountData(fan.id)).follow_requests).toHaveLength(2);
    await pool.query(`UPDATE follow_requests SET created_at = NOW() - INTERVAL '90 days', closed_at = closed_at - INTERVAL '31 days' WHERE requester_id = $1`, [fan.id]);
    await require('../../lib/follows').purgeClosedFollowRequests();
    const { rows } = await pool.query('SELECT owner_id FROM follow_requests WHERE requester_id = $1', [fan.id]);
    expect(rows).toEqual([{ owner_id: a.id }]);
  });
});
