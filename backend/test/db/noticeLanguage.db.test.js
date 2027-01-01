'use strict';
/** Notifications are saved in both languages, listed with both, and sent to the phone in the account's language. */
const mockSend = jest.fn().mockResolvedValue(undefined);
process.env.VAPID_PUBLIC_KEY = 'test'; process.env.VAPID_PRIVATE_KEY = 'test';
jest.mock('../../lib/webPush', () => ({ loadWebPush: () => ({ setVapidDetails: () => undefined, sendNotification: mockSend }) }));
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { saveNotice, likedNotice } = require('../../lib/notices');

let app; let user; let push;
const list = () => request(app).get('/api/notifications').set({ Authorization: `Bearer ${accessToken(user.id)}` });
beforeAll(async () => {
  push = require('../../routes/push');
  app = express();
  app.use('/api/notifications', require('../../routes/notifications'));
  user = await createUser();
  await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, 'k', 'a')", [user.id, `https://fcm.googleapis.com/fcm/send/${user.id}`]);
});
afterAll(async () => { await deleteUser(user.id); });
beforeEach(async () => { mockSend.mockClear(); await pool.query('DELETE FROM notifications WHERE user_id=$1', [user.id]); });

it('lists both languages; one saved before migrate152 has English only', async () => {
  await saveNotice(pool, user.id, 'like', likedNotice('Selam'), '/feed?post=1');
  await pool.query("INSERT INTO notifications (user_id, type, title) VALUES ($1, 'order', 'Old')", [user.id]);
  const { body } = await list();
  expect(body.notifications.find((n) => n.type === 'like')).toMatchObject({ title: 'Selam liked your post', title_am: 'Selam ልጥፍዎን ወደውታል', body_am: '' });
  expect(body.notifications.find((n) => n.type === 'order')).toMatchObject({ title: 'Old', title_am: null, body_am: null });
});

it('groups likes of one post in both languages', async () => {
  for (const name of ['Selam', 'Abel']) await saveNotice(pool, user.id, 'like', likedNotice(name), '/feed?post=1');
  const { body } = await list();
  expect(body.notifications).toHaveLength(1);
  expect(body.notifications[0]).toMatchObject({ title: '2 people liked your post', title_am: '2 ሰዎች ልጥፍዎን ወደውታል' });
});

it.each([['am', 'Selam ልጥፍዎን ወደውታል'], ['en', 'Selam liked your post'], [null, 'Selam liked your post']])('sends the phone the account language (%s)', async (language, title) => {
  await pool.query('UPDATE users SET language=$2 WHERE id=$1', [user.id, language]);
  const n = likedNotice('Selam');
  await push.sendPushToUser(user.id, n.title, n.body, '/feed?post=1', n.am);
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockSend.mock.calls[0][1])).toMatchObject({ title, url: '/feed?post=1' });
});

it('sends a text with one language as it is', async () => {
  await pool.query("UPDATE users SET language='am' WHERE id=$1", [user.id]);
  await push.sendPushToUser(user.id, 'Typed', 'text');
  expect(JSON.parse(mockSend.mock.calls[0][1]).title).toBe('Typed');
});
