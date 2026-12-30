'use strict';

/**
 * A person can have several user_profiles rows (their own and one per business). A business profile added after they
 * set their privacy starts with the open defaults; it must never decide who can reach or see the person.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, addBusinessProfileReadFirst, accessToken, deleteUser } = require('./helpers');
const { messageRefusal } = require('../../lib/socialGraph');

const app = express();
app.use(express.json());
app.use('/api/social', require('../../routes/social'));
app.use('/api/messages', require('../../routes/messages'));
app.use('/api/posts', require('../../routes/posts'));

let person; let stranger;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

beforeAll(async () => {
  person = await createUser();
  stranger = await createUser();
  await request(app).put('/api/social/privacy').set(auth(person))
    .send({ profile_visibility: 'private', message_policy: 'nobody', presence_visibility: 'nobody', default_comment_policy: 'off' }).expect(200);
  await addBusinessProfileReadFirst(person.id);
});
afterAll(async () => { for (const u of [person, stranger]) await deleteUser(u.id); });

describe('privacy settings come from the person\'s own profile', () => {
  it('who can message me', async () => {
    expect(await messageRefusal(stranger.id, person.id)).toMatch(/isn’t taking new messages/);
  });

  it('online status', async () => {
    const res = await request(app).get(`/api/messages/presence/${person.id}`).set(auth(stranger));
    expect(res.body).toMatchObject({ hidden: true, status: 'offline', last_seen: null });
  });

  it('who can comment on a new post, and the name on it', async () => {
    const res = await request(app).post('/api/posts').set(auth(person)).send({ content: 'hello' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ comment_policy: 'off', author_name: 'DB Test' });
  });

  it('the Privacy screen shows what is in force', async () => {
    expect((await request(app).get('/api/social/privacy').set(auth(person))).body)
      .toMatchObject({ profile_visibility: 'private', message_policy: 'nobody', presence_visibility: 'nobody' });
  });
});
