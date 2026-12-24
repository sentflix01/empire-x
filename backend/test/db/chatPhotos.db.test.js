'use strict';

/**
 * Chat photos are private (DECISIONS.md 2026-12-09, decision 5; NB-077):
 * uploaded to private storage under messages/<chat>/<sender>/, stored on the
 * message as a "private:" reference and served through links signed on read
 * (1 hour for members, 60 seconds for an admin or moderator who is not in the
 * chat). Real Postgres; local private storage in a temporary folder, so no
 * storage service is touched.
 */
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

const PRIVATE_DIR = `private-uploads-chat-test-${process.pid}`;
process.env.PRIVATE_UPLOAD_DIR = PRIVATE_DIR;
process.env.API_URL = 'http://api.test';
delete process.env.SUPABASE_URL;
delete process.env.PRIVATE_SUPABASE_BUCKET;
delete process.env.RECEIPTS_SUPABASE_BUCKET;

jest.mock('../../lib/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const html = Buffer.from('<html><script>alert(1)</script></html>');

let app;
const users = {};
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const api = (method, p, u) => request(app)[method](`/api/messages${p}`).set(auth(u));
const upload = (u, convId, body = png, contentType = 'image/png', filename = 'photo.png') =>
  api('post', `/conversations/${convId}/attachments`, u).attach('file', body, { filename, contentType });
const send = (u, convId, body) => api('post', `/conversations/${convId}/messages`, u).send(body);
/** Seconds until a local signed link expires. */
const ttlOf = (url) => Number(new URL(url).searchParams.get('expires')) - Math.floor(Date.now() / 1000);

let conv; let otherConv;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/private-files', require('../../routes/privateFiles'));
  for (const name of ['alice', 'bob', 'carol', 'admin']) users[name] = await createUser();
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [users.admin.id]);
  conv = (await api('post', '/conversations/find-or-create', users.alice).send({ target_user_id: users.bob.id })).body;
  otherConv = (await api('post', '/conversations/find-or-create', users.alice).send({ target_user_id: users.carol.id })).body;
  // Bob accepts, so he may send photos too.
  await send(users.bob, conv.id, { content: 'hi' });
});

afterAll(async () => {
  for (const u of Object.values(users)) await deleteUser(u.id);
  fs.rmSync(path.join(process.cwd(), PRIVATE_DIR), { recursive: true, force: true });
  await require('../../db/pool').closeAllPools();
  await pool.end();
});

describe('uploading a chat photo', () => {
  it('stores it privately for this chat and sender and returns a reference plus a 1-hour link', async () => {
    const res = await upload(users.alice, conv.id);
    expect(res.status).toBe(201);
    expect(res.body.ref).toMatch(new RegExp(`^private:messages/${conv.id}/${users.alice.id}/[0-9a-f-]+\\.png$`));
    expect(res.body.url).toMatch(/^http:\/\/api\.test\/api\/private-files\/messages\//);
    expect(ttlOf(res.body.url)).toBeGreaterThan(3590);
    expect(ttlOf(res.body.url)).toBeLessThanOrEqual(3600);
    // Nothing went to the public uploads folder.
    const key = res.body.ref.slice('private:'.length);
    expect(fs.existsSync(path.join(process.cwd(), PRIVATE_DIR, ...key.split('/')))).toBe(true);
  });

  it('refuses people outside the chat and files that are not photos', async () => {
    expect((await upload(users.carol, conv.id)).status).toBe(403);
    expect((await upload(users.alice, conv.id, html, 'text/html', 'x.html')).status).toBe(415);
    expect((await upload(users.alice, conv.id, html, 'image/png', 'x.png')).status).toBe(415);
  });

  it('fails closed with a clear code in production without a private bucket', async () => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await upload(users.alice, conv.id);
      expect(res.status).toBe(503);
      expect(res.body).toEqual({ error: expect.stringMatching(/unavailable/i), code: 'PRIVATE_STORAGE_UNAVAILABLE' });
      // The person is not told about server settings.
      expect(JSON.stringify(res.body)).not.toContain('PRIVATE_SUPABASE_BUCKET');
    } finally {
      process.env.NODE_ENV = before;
    }
  });
});

describe('sending and reading a chat photo', () => {
  let message;

  it('accepts only the sender\'s own reference for this chat', async () => {
    const mine = (await upload(users.alice, conv.id)).body.ref;
    const elsewhere = (await upload(users.alice, otherConv.id)).body.ref;
    const bobs = (await upload(users.bob, conv.id)).body.ref;
    expect((await send(users.alice, conv.id, { type: 'image', content: elsewhere })).status).toBe(422);
    expect((await send(users.alice, conv.id, { type: 'image', content: bobs })).status).toBe(422);
    expect((await send(users.alice, conv.id, { type: 'image', content: 'private:verification/x/y.png' })).status).toBe(422);
    const res = await send(users.alice, conv.id, { type: 'image', content: mine });
    expect(res.status).toBe(201);
    message = res.body;
    // The sender gets a signed link back, never the reference.
    expect(message.content).toMatch(/^http:\/\/api\.test\/api\/private-files\//);
    expect(message.media_expires_at).toEqual(expect.any(String));
    const { rows: [row] } = await pool.query('SELECT content FROM messages WHERE id=$1', [message.id]);
    expect(row.content).toBe(mine);
  });

  it('gives members a 1-hour link that serves the photo', async () => {
    const res = await api('get', `/conversations/${conv.id}/messages`, users.bob);
    expect(res.status).toBe(200);
    const photo = res.body.find((m) => m.id === message.id);
    expect(photo.content).not.toContain('private:');
    expect(ttlOf(photo.content)).toBeGreaterThan(3590);
    const file = await request(app).get(new URL(photo.content).pathname + new URL(photo.content).search);
    expect(file.status).toBe(200);
    expect(file.headers['cache-control']).toBe('private, no-store');
  });

  it('keeps an admin out of a chat with nothing reported (NB-314)', async () => {
    expect((await api('get', `/conversations/${conv.id}/messages`, users.admin)).status).toBe(403);
    expect((await api('get', `/messages/${message.id}/media`, users.admin)).status).toBe(404);
  });

  it('gives an admin a 60-second link once a message there is reported, read-only and logged', async () => {
    await pool.query("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'message', $2, 'spam')", [users.bob.id, message.id]);
    const res = await api('get', `/conversations/${conv.id}/messages`, users.admin);
    expect(res.status).toBe(200);
    const photo = res.body.find((m) => m.id === message.id);
    expect(ttlOf(photo.content)).toBeGreaterThan(50);
    expect(ttlOf(photo.content)).toBeLessThanOrEqual(60);
    expect((await send(users.admin, conv.id, { content: 'hello' })).status).toBe(403);
    expect((await api('post', `/messages/${message.id}/forward`, users.admin).send({ target_conversation_id: conv.id })).status).toBe(404);
    await new Promise((r) => { setTimeout(r, 200); });
    const { rows } = await pool.query("SELECT 1 FROM audit_logs WHERE actor_id = $1 AND action = 'admin.override'", [users.admin.id]);
    expect(rows.length).toBeGreaterThan(0);
  });

  it('refreshes one photo link for members (1 hour) and admins (60 s), and nobody else', async () => {
    const member = await api('get', `/messages/${message.id}/media`, users.bob);
    expect(member.status).toBe(200);
    expect(ttlOf(member.body.url)).toBeGreaterThan(3590);
    const admin = await api('get', `/messages/${message.id}/media`, users.admin);
    expect(admin.status).toBe(200);
    expect(ttlOf(admin.body.url)).toBeLessThanOrEqual(60);
    expect((await api('get', `/messages/${message.id}/media`, users.carol)).status).toBe(404);
    // A text message has no photo.
    const text = (await send(users.alice, conv.id, { content: 'no photo here' })).body;
    expect((await api('get', `/messages/${text.id}/media`, users.bob)).status).toBe(404);
  });

  it('gives no link for a message the member deleted for themselves', async () => {
    expect((await api('delete', `/messages/${message.id}/for-me`, users.bob)).status).toBe(200);
    expect((await api('get', `/messages/${message.id}/media`, users.bob)).status).toBe(404);
    // Alice still sees it.
    expect((await api('get', `/messages/${message.id}/media`, users.alice)).status).toBe(200);
  });

  it('gives members no link once a moderator hid the message; an admin still gets 60 s to review it', async () => {
    await pool.query("UPDATE messages SET removed_at=NOW(), removal_reason='test' WHERE id=$1", [message.id]);
    try {
      expect((await api('get', `/messages/${message.id}/media`, users.alice)).status).toBe(404);
      const admin = await api('get', `/messages/${message.id}/media`, users.admin);
      expect(admin.status).toBe(200);
      expect(ttlOf(admin.body.url)).toBeLessThanOrEqual(60);
    } finally {
      await pool.query('UPDATE messages SET removed_at=NULL, removal_reason=NULL WHERE id=$1', [message.id]);
    }
  });
});
