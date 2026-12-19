'use strict';

/**
 * Telegram settings (audit F-005), real Postgres. The routes used the wrong
 * table, so every call failed and no notification was sent; the toggle route
 * did not exist and disconnect used a method the backend did not accept.
 */
process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
process.env.TELEGRAM_BOT_USERNAME = 'example_test_bot';
process.env.TELEGRAM_WEBHOOK_SECRET = 'test-webhook-secret-0123456789';
const request = require('supertest');
const express = require('express');
const { createUser, accessToken, deleteUser } = require('./helpers');

const sent = [];
global.fetch = jest.fn(async (_url, opts) => { sent.push(JSON.parse(opts.body)); return { ok: true, status: 200 }; });
const telegram = require('../../routes/telegram');

let app; let person;
const auth = () => ({ Authorization: `Bearer ${accessToken(person.id)}` });
/** Links a chat the way a person does since NB-530: the one-time link, then Start in Telegram. */
async function linkChat(chatId) {
  const { body } = await request(app).post('/api/telegram/link').set(auth()).send({}).expect(200);
  const token = new URL(body.url).searchParams.get('start');
  await request(app).post('/api/telegram/webhook')
    .set('X-Telegram-Bot-Api-Secret-Token', process.env.TELEGRAM_WEBHOOK_SECRET)
    .send({ update_id: 1, message: { text: `/start ${token}`, chat: { id: chatId, type: 'private' } } })
    .expect(200);
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/telegram', telegram);
  person = await createUser();
});
afterAll(async () => { await deleteUser(person.id); });

it('starts disconnected, and the toggle refuses until a chat is connected', async () => {
  const status = await request(app).get('/api/telegram/status').set(auth()).expect(200);
  expect(status.body).toEqual({
    connected: false, notifications_enabled: false, bot_configured: true,
    linking_available: true, bot_username: 'example_test_bot', needs_relink: false,
  });
  expect((await request(app).put('/api/telegram/notifications').set(auth()).send({ enabled: true })).status).toBe(409);
});

it('connects through the bot, never with a typed chat id (NB-530)', async () => {
  for (const typed of ['123456789', 'abc', { id: 1 }]) {
    expect((await request(app).post('/api/telegram/connect').set(auth()).send({ chat_id: typed })).status).toBe(410);
  }
  await linkChat(123456789);
  const status = await request(app).get('/api/telegram/status').set(auth());
  expect(status.body).toMatchObject({ connected: true, notifications_enabled: true });
});

it('sends notifications only while they are on', async () => {
  sent.length = 0;
  fetch.mockClear();
  await telegram.notifyUser(person.id, 'Hello');
  expect(sent).toEqual([expect.objectContaining({ chat_id: '123456789', text: 'Hello' })]);

  const off = await request(app).put('/api/telegram/notifications').set(auth()).send({ enabled: false });
  expect(off.body).toEqual({ enabled: false });
  await telegram.notifyUser(person.id, 'Hidden');
  expect(sent).toHaveLength(1);

  expect((await request(app).put('/api/telegram/notifications').set(auth()).send({ enabled: 'yes' })).status).toBe(400);
  expect((await request(app).put('/api/telegram/notifications').set(auth()).send({ enabled: true })).body).toEqual({ enabled: true });
});

it('disconnects with DELETE (the settings screen) and POST', async () => {
  await request(app).delete('/api/telegram/disconnect').set(auth()).expect(200);
  expect((await request(app).get('/api/telegram/status').set(auth())).body.connected).toBe(false);
  await linkChat(100123);
  await request(app).post('/api/telegram/disconnect').set(auth()).expect(200);
  sent.length = 0;
  await telegram.notifyUser(person.id, 'After disconnect');
  expect(sent).toEqual([]);
});
