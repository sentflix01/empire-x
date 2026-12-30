'use strict';

/**
 * QA pass 3, the low messaging items (T-11, T-12, T-13, T-15, T-20; DECISIONS 2026-12-28), real Postgres:
 * - T-11: a message I deleted for myself stays out of search, pins and reactions;
 * - T-12: Saved holds only messages from chats I am in;
 * - T-13: a block stops reactions and pins in a direct chat, and nothing in a channel;
 * - T-15: a request without a business waits in Requests when the receiver does not follow the sender;
 * - T-20: the chat list can be filtered by business.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

let app;
const users = [];
const make = async () => { const u = await createUser(); users.push(u); return u; };
const api = (method, path, u) => request(app)[method](`/api/messages${path}`).set({ Authorization: `Bearer ${accessToken(u.id)}` });
const openDm = async (a, b) => (await api('post', '/conversations/find-or-create', a).send({ target_user_id: b.id })).body;
const send = async (u, convId, content) => {
  const res = await api('post', `/conversations/${convId}/messages`, u).send({ content });
  expect(res.status).toBe(201);
  return res.body;
};
const block = (a, b) => pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, b.id]);
const follow = (a, b) => pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)', [a.id, b.id]);

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use('/api/messages', require('../../routes/messages'));
});
afterAll(async () => { for (const u of users) await deleteUser(u.id); });

describe('T-11: messages I deleted for myself', () => {
  let a; let b; let conv; let hidden; let kept;
  beforeAll(async () => {
    a = await make(); b = await make();
    conv = await openDm(a, b);
    hidden = await send(a, conv.id, 'zebracrossing hidden');
    kept = await send(a, conv.id, 'zebracrossing kept');
    for (const m of [hidden, kept]) await api('post', `/messages/${m.id}/pin`, a).expect(201);
    await api('delete', `/messages/${hidden.id}/for-me`, b).expect(200);
  });
  const found = async (u, q) => (await api('get', '/search', u).query({ q }).expect(200)).body;

  it('leaves it out of my search and its total, by word and by part of a word', async () => {
    for (const q of ['zebracrossing', 'bracross']) {
      const mine = await found(b, q);
      expect(mine.messages.map((m) => m.id)).toEqual([kept.id]);
      expect(mine.total).toBe(1);
      expect((await found(a, q)).total).toBe(2);
    }
  });

  it('leaves it out of my pins, not the other person’s', async () => {
    const pins = async (u) => (await api('get', `/conversations/${conv.id}/pins`, u).expect(200)).body.map((p) => p.message_id).sort();
    expect(await pins(b)).toEqual([kept.id]);
    expect(await pins(a)).toEqual([hidden.id, kept.id].sort());
  });

  it('answers 404 for its reactions and for pinning it', async () => {
    await api('get', `/messages/${hidden.id}/reactions`, b).expect(404);
    await api('post', `/messages/${hidden.id}/reactions`, b).send({ emoji: '👍' }).expect(404);
    await api('post', `/messages/${hidden.id}/pin`, b).expect(404);
    await api('post', `/messages/${hidden.id}/reactions`, a).send({ emoji: '👍' }).expect(201);
  });

  it('hides everything from before "delete chat for me"', async () => {
    await api('delete', `/conversations/${conv.id}/for-me`, b).expect(200);
    expect((await found(b, 'zebracrossing')).total).toBe(0);
    expect((await api('get', `/conversations/${conv.id}/pins`, b).expect(200)).body).toEqual([]);
  });
});

describe('T-12: saved messages', () => {
  it('only saves a message from a chat I am in, and only one I can see', async () => {
    const [a, b, outsider] = [await make(), await make(), await make()];
    const conv = await openDm(a, b);
    const m = await send(a, conv.id, 'private words');
    await api('post', `/saved/${m.id}`, outsider).expect(404);
    // A row saved before this rule must not show the text either.
    await pool.query('INSERT INTO saved_messages (user_id, message_id) VALUES ($1, $2)', [outsider.id, m.id]);
    expect((await api('get', '/saved', outsider).expect(200)).body).toEqual([]);

    await api('post', `/saved/${m.id}`, b).expect(201);
    expect((await api('get', '/saved', b).expect(200)).body.map((s) => s.message_id)).toEqual([m.id]);
    await api('delete', `/messages/${m.id}/for-me`, b).expect(200);
    expect((await api('get', '/saved', b).expect(200)).body).toEqual([]);
  });
});

describe('T-13: a block in a direct chat', () => {
  it('stops new reactions and pins both ways, and still lets me take my reaction back', async () => {
    const [a, b] = [await make(), await make()];
    const conv = await openDm(a, b);
    const m = await send(a, conv.id, 'hello');
    await api('post', `/messages/${m.id}/reactions`, b).send({ emoji: '👍' }).expect(201);
    await api('post', `/messages/${m.id}/pin`, b).expect(201);
    await block(a, b);
    for (const u of [a, b]) {
      await api('post', `/messages/${m.id}/reactions`, u).send({ emoji: '😂' }).expect(403);
      await api('post', `/messages/${m.id}/pin`, u).expect(403);
      await api('delete', `/messages/${m.id}/pin`, u).expect(403);
    }
    const res = await api('delete', `/messages/${m.id}/reactions`, b).send({ emoji: '👍' }).expect(200);
    expect(res.body.reactions).toEqual({});
  });

  it('leaves channels alone: a subscriber who may not post can still react', async () => {
    const [owner, reader] = [await make(), await make()];
    const channel = await api('post', '/conversations', owner).send({ type: 'channel', name: 'News', participant_ids: [reader.id] }).expect(201);
    const m = await send(owner, channel.body.id, 'news');
    await api('post', `/conversations/${channel.body.id}/messages`, reader).send({ content: 'hi' }).expect(403);
    await api('post', `/messages/${m.id}/reactions`, reader).send({ emoji: '🔥' }).expect(201);
  });
});

describe('T-15: a request without a business', () => {
  const boxOf = async (u, box) => (await api('get', '/conversations', u).query({ box }).expect(200)).body.map((c) => c.id);

  it('waits in Requests when the receiver does not follow the sender', async () => {
    const [customer, owner] = [await make(), await make()];
    const res = await api('post', '/inquiry', customer).send({ receiver_id: owner.id, subject: 'Quote', body: 'How much?' }).expect(201);
    expect(await boxOf(owner, 'requests')).toEqual([res.body.conversation_id]);
    expect(await boxOf(owner, 'chats')).toEqual([]);
    expect(await boxOf(customer, 'chats')).toEqual([res.body.conversation_id]);
  });

  it('goes to the main inbox when the receiver follows the sender', async () => {
    const [customer, owner] = [await make(), await make()];
    await follow(owner, customer);
    const res = await api('post', '/inquiry', customer).send({ receiver_id: owner.id, subject: 'Quote', body: 'How much?' }).expect(201);
    expect(await boxOf(owner, 'chats')).toEqual([res.body.conversation_id]);
  });
});

describe('T-20: the chat list for one business', () => {
  it('returns that business’s chats only', async () => {
    const [owner, customer] = [await make(), await make()];
    const { businessId } = await createPublicBusiness(owner.id);
    const res = await api('post', '/inquiry', customer).send({ receiver_id: owner.id, business_id: businessId, subject: 'Quote', body: 'How much?' }).expect(201);
    await openDm(customer, owner);
    const list = await api('get', '/conversations', customer).query({ business_id: businessId }).expect(200);
    expect(list.body.map((c) => c.id)).toEqual([res.body.conversation_id]);
  });
});

describe('members added together', () => {
  it('keeps one order for the saved ids and names, with the admin first', async () => {
    const people = [await make(), await make(), await make(), await make()];
    const [owner, ...others] = people;
    for (const u of people) await pool.query('UPDATE user_profiles SET display_name = $2 WHERE user_id = $1', [u.id, `Name ${u.id}`]);
    const group = await api('post', '/conversations', owner).send({ name: 'Order', participant_ids: others.map((u) => u.id) }).expect(201);
    // Rewriting the owner's row moves it to the end of the table, the order an unsorted tie comes back in.
    await pool.query('UPDATE conversation_participants SET role = role WHERE conversation_id = $1 AND user_id = $2', [group.body.id, owner.id]);
    const late = await make();
    await api('post', `/conversations/${group.body.id}/members`, owner).send({ user_id: late.id }).expect(200);
    const { rows: [saved] } = await pool.query('SELECT participant_ids, participant_names FROM conversations WHERE id = $1', [group.body.id]);
    const ids = JSON.parse(saved.participant_ids);
    expect(ids).toEqual([owner.id, ...others.map((u) => u.id).sort(), late.id]);
    expect(JSON.parse(saved.participant_names).slice(0, 4)).toEqual(ids.slice(0, 4).map((id) => `Name ${id}`));
  });
});
