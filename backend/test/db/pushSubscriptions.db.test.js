'use strict';

/**
 * Push subscriptions against a real Postgres (audit NB-527, NB-528, NB-529).
 * Subscribing always answered 500 before migrate119.
 */
const mockSend = jest.fn(async () => undefined);
jest.mock('../../lib/webPush', () => ({ loadWebPush: () => ({ setVapidDetails: jest.fn(), sendNotification: mockSend }) }));
process.env.VAPID_PUBLIC_KEY = 'test-public'; process.env.VAPID_PRIVATE_KEY = 'test-private';

const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate119 = require('../../db/migrate119');
const push = require('../../routes/push');
const { revokeAllSessions } = require('../../lib/authSecurityStore');

const app = express();
app.use(express.json());
app.use('/api/push', push);
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const keys = { p256dh: `B${'A'.repeat(86)}`, auth: 'A'.repeat(22) };
const run = `${process.pid}-${Date.now()}`;
const address = (name) => `https://fcm.googleapis.com/fcm/send/${run}-${name}`;
const subscribe = (user, endpoint) => request(app).post('/api/push/subscribe').set(auth(user)).send({ endpoint, keys });
const endpoints = async (user) => (await pool.query('SELECT endpoint FROM push_subscriptions WHERE user_id = $1', [user.id])).rows.map((r) => r.endpoint);

const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
beforeEach(() => { mockSend.mockReset(); mockSend.mockResolvedValue(undefined); });
afterAll(async () => { for (const u of users) await deleteUser(u.id); });

test('a browser subscribes, gets notifications, and turns them off', async () => {
  const user = await newUser(); const endpoint = address('one');
  expect((await subscribe(user, endpoint)).status).toBe(201);
  expect((await subscribe(user, endpoint)).status).toBe(201); // again: still one row
  expect(await endpoints(user)).toEqual([endpoint]);

  await push.sendPushToUser(user.id, 'Title', 'Body');
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(mockSend.mock.calls[0][0]).toEqual({ endpoint, keys });
  expect(mockSend.mock.calls[0][2]).toMatchObject({ timeout: 10_000 });

  expect((await request(app).delete('/api/push/unsubscribe').set(auth(user)).send({ endpoint })).status).toBe(200);
  expect(await endpoints(user)).toEqual([]);
});

test('a shared browser belongs to whoever turned push on last; only they can turn it off', async () => {
  const first = await newUser(); const second = await newUser(); const endpoint = address('shared');
  await subscribe(first, endpoint).expect(201);
  await subscribe(second, endpoint).expect(201);
  expect(await endpoints(first)).toEqual([]);
  await request(app).delete('/api/push/subscribe').set(auth(first)).send({ endpoint }).expect(200);
  expect(await endpoints(second)).toEqual([endpoint]);
  await request(app).delete('/api/push/subscribe').set(auth(second)).send({ endpoint }).expect(200); // the older path
  expect(await endpoints(second)).toEqual([]);
});

test('only a browser push service is accepted, and nothing else is ever sent to', async () => {
  const user = await newUser();
  const res = await subscribe(user, 'https://169.254.169.254/latest');
  expect([res.status, res.body.code]).toEqual([400, 'PUSH_ENDPOINT_NOT_ALLOWED']);
  const bad = await request(app).post('/api/push/subscribe').set(auth(user)).send({ endpoint: address('keys'), keys: { p256dh: 'x', auth: 'y' } });
  expect([bad.status, bad.body.code]).toEqual([400, 'PUSH_KEYS_INVALID']);
  await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, 'https://internal.test/x', 'p', 'a')", [user.id]);
  await push.sendPushToUser(user.id, 'Title', 'Body');
  expect(mockSend).not.toHaveBeenCalled();
});

test('an account keeps its 10 newest browsers; a browser that is gone is forgotten', async () => {
  const user = await newUser();
  for (let i = 0; i < 11; i += 1) await subscribe(user, address(`many-${i}`)).expect(201);
  const kept = await endpoints(user);
  expect(kept).toHaveLength(10);
  expect(kept).not.toContain(address('many-0'));
  mockSend.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
  await push.sendPushToUser(user.id, 'Title', 'Body');
  expect(await endpoints(user)).toHaveLength(9);
});

test('ending all sessions stops push on every device of that account only', async () => {
  const user = await newUser(); const other = await newUser();
  await subscribe(user, address('phone')).expect(201);
  await subscribe(user, address('laptop')).expect(201);
  await subscribe(other, address('other')).expect(201);
  await revokeAllSessions(user.id);
  expect(await endpoints(user)).toEqual([]);
  expect(await endpoints(other)).toEqual([address('other')]);
});

test('migrate119 keeps the newest row of a duplicated address and can run twice', async () => {
  const older = await newUser(); const newer = await newUser(); const endpoint = address('dup');
  await pool.query('ALTER TABLE push_subscriptions DROP CONSTRAINT push_subscriptions_endpoint_key');
  await pool.query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
     VALUES ($1, $3, 'p', 'a', NOW() - INTERVAL '1 day'), ($2, $3, 'p', 'a', NOW())`, [older.id, newer.id, endpoint]);
  await migrate119(pool); await migrate119(pool);
  expect(await endpoints(older)).toEqual([]);
  expect(await endpoints(newer)).toEqual([endpoint]);
});
