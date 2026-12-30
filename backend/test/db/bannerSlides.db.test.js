'use strict';

/**
 * Feed banner slides (DECISIONS 2026-12-27, "The feed banner becomes a video slider the admin manages"), real
 * Postgres: the nine built-in slides added by migrate143 (their files exist in frontend-next/public/promo), the public
 * list (only slides that are on, in order, with captions), admin-only management (create, edit, reorder, switch off,
 * remove), built-in slides that keep their video and cannot be removed, link validation, and audit rows.
 */
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { BUILT_IN } = require('../../db/migrate143');

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const PUBLIC = path.join(__dirname, '../../../frontend-next/public');

let app; let admin; let member; let saved;
const created = [];

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/banner-slides', require('../../routes/bannerSlides'));
  [admin, member] = await Promise.all([createUser(), createUser()]);
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  // The built-in rows are shared with the rest of the database: put their order and on/off back afterwards.
  saved = (await pool.query('SELECT id, position, active, title_en FROM banner_slides WHERE builtin_key IS NOT NULL')).rows;
});

afterAll(async () => {
  if (created.length) await pool.query('DELETE FROM banner_slides WHERE id = ANY($1::uuid[])', [created]);
  for (const s of saved) await pool.query('UPDATE banner_slides SET position = $2, active = $3, title_en = $4 WHERE id = $1', [s.id, s.position, s.active, s.title_en]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [[admin.id, member.id]]);
  await deleteUser(admin.id);
  await deleteUser(member.id);
});

describe('built-in slides', () => {
  it('are the nine from migrate143, and every file they name exists', async () => {
    const { rows } = await pool.query('SELECT builtin_key, clip_url, thumbnail_url, video_url, captions_en, captions_am FROM banner_slides WHERE builtin_key IS NOT NULL');
    expect(rows.map((r) => r.builtin_key).sort()).toEqual(BUILT_IN.map((b) => b[1]).sort());
    for (const r of rows) {
      for (const url of [r.clip_url, r.thumbnail_url, r.video_url, r.captions_en, r.captions_am]) {
        expect(fs.existsSync(path.join(PUBLIC, url))).toBe(true);
      }
    }
  });

  it('start with the first slide\'s clip from migrate144 (the phone on the right, clear of the title pill)', async () => {
    const { NEW_CLIP, NEW_THUMBNAIL } = require('../../db/migrate144');
    const row = (await pool.query("SELECT clip_url, thumbnail_url FROM banner_slides WHERE builtin_key = 'website'")).rows[0];
    expect(row).toEqual({ clip_url: NEW_CLIP, thumbnail_url: NEW_THUMBNAIL });
  });

  it('keep their video and cannot be removed, but can be retitled and switched off', async () => {
    const [id] = BUILT_IN[1];
    const media = await request(app).patch(`/api/banner-slides/admin/${id}`).set(auth(admin)).send({ clip_url: 'https://example.com/x.mp4' });
    expect(media.status).toBe(422);
    const removed = await request(app).delete(`/api/banner-slides/admin/${id}`).set(auth(admin));
    expect(removed.status).toBe(409);
    expect(removed.body.code).toBe('BUILT_IN');
    const off = await request(app).patch(`/api/banner-slides/admin/${id}`).set(auth(admin)).send({ active: false, title_en: 'How it works' });
    expect(off.status).toBe(200);
    const list = (await request(app).get('/api/banner-slides')).body.slides;
    expect(list.find((s) => s.id === id)).toBeUndefined();
  });
});

describe('the public list', () => {
  it('has only slides that are on, in order, with captions for built-in slides', async () => {
    const res = await request(app).get('/api/banner-slides');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toMatch(/public/);
    const builtIn = res.body.slides.find((s) => s.builtIn === 'website');
    expect(builtIn).toMatchObject({ kind: 'file', clip: '/promo/banner-website-960x360-v1.mp4', captions: { en: '/promo/owner-v3.en.vtt', am: '/promo/owner-v3.am.vtt' } });
    expect(builtIn.title).toEqual({ en: 'Build your mini website', am: expect.any(String) });
  });
});

describe('admin management', () => {
  it('refuses people who are not admins', async () => {
    expect((await request(app).get('/api/banner-slides/admin')).status).toBe(401);
    expect((await request(app).get('/api/banner-slides/admin').set(auth(member))).status).toBe(403);
    expect((await request(app).post('/api/banner-slides/admin').set(auth(member)).send({ kind: 'youtube', title_en: 'x', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' })).status).toBe(403);
  });

  it('adds a YouTube slide with a tidy link and a thumbnail, and writes an audit row', async () => {
    const res = await request(app).post('/api/banner-slides/admin').set(auth(admin))
      .send({ kind: 'youtube', title_en: 'Order and pay', title_am: '', youtube_url: 'https://youtu.be/dQw4w9WgXcQ?si=abc' });
    expect(res.status).toBe(201);
    created.push(res.body.slide.id);
    expect(res.body.slide.youtube_url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    const list = (await request(app).get('/api/banner-slides')).body.slides;
    expect(list.find((s) => s.id === res.body.slide.id)).toMatchObject({ kind: 'youtube', thumbnail: expect.stringContaining('dQw4w9WgXcQ') });
    const audit = await pool.query("SELECT 1 FROM audit_logs WHERE action = 'banner_slide.create' AND entity_id = $1", [res.body.slide.id]);
    expect(audit.rowCount).toBe(1);
  });

  it('refuses links that are not YouTube or not HTTPS', async () => {
    const notYoutube = await request(app).post('/api/banner-slides/admin').set(auth(admin)).send({ kind: 'youtube', title_en: 'x', youtube_url: 'https://example.com/watch?v=dQw4w9WgXcQ' });
    expect(notYoutube.status).toBe(422);
    const http = await request(app).post('/api/banner-slides/admin').set(auth(admin)).send({ kind: 'file', title_en: 'x', clip_url: 'http://example.com/a.mp4', thumbnail_url: 'https://example.com/a.webp' });
    expect(http.status).toBe(422);
    const noTitle = await request(app).post('/api/banner-slides/admin').set(auth(admin)).send({ kind: 'youtube', title_en: '', youtube_url: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(noTitle.status).toBe(422);
  });

  it('adds an uploaded video, reorders every slide, and removes the admin\'s own slide', async () => {
    const file = await request(app).post('/api/banner-slides/admin').set(auth(admin))
      .send({ kind: 'file', title_en: 'Change your website', clip_url: 'https://cdn.example.com/a.mp4', thumbnail_url: 'https://cdn.example.com/a.webp' });
    expect(file.status).toBe(201);
    created.push(file.body.slide.id);
    const all = (await request(app).get('/api/banner-slides/admin').set(auth(admin))).body.slides.map((s) => s.id);
    const order = [file.body.slide.id, ...all.filter((id) => id !== file.body.slide.id)];
    expect((await request(app).put('/api/banner-slides/admin/order').set(auth(admin)).send({ ids: order })).status).toBe(200);
    const first = (await request(app).get('/api/banner-slides')).body.slides[0];
    expect(first.id).toBe(file.body.slide.id);
    const bad = await request(app).put('/api/banner-slides/admin/order').set(auth(admin)).send({ ids: [file.body.slide.id, file.body.slide.id] });
    expect(bad.status).toBe(422);
    expect((await request(app).delete(`/api/banner-slides/admin/${file.body.slide.id}`).set(auth(admin))).status).toBe(200);
    const audit = await pool.query("SELECT 1 FROM audit_logs WHERE action = 'banner_slide.delete' AND entity_id = $1", [file.body.slide.id]);
    expect(audit.rowCount).toBe(1);
  });
});

describe('YouTube links', () => {
  const { youtubeId } = require('../../routes/bannerSlides');
  it('reads the id from every common shape', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ]) expect(youtubeId(link)).toBe('dQw4w9WgXcQ');
  });

  it('refuses other sites, other schemes and ids that are not 11 characters', () => {
    for (const link of [
      'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)//youtu.be/dQw4w9WgXcQ',
      'https://youtu.be/short', 'https://www.youtube.com/watch?v=dQw4w9WgXcQextra', 'https://www.youtube.com/channel/dQw4w9WgXcQ', '',
    ]) expect(youtubeId(link)).toBeNull();
  });

  it('stays fast on a long crafted link (CodeQL js/polynomial-redos)', () => {
    const crafted = `youtube.com/watch?${'youtube.com/watch?a'.repeat(5000)}`;
    const started = process.hrtime.bigint();
    expect(youtubeId(crafted)).toBeNull();
    expect(Number(process.hrtime.bigint() - started) / 1e6).toBeLessThan(20);
  });
});

