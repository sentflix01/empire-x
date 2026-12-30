'use strict';

/**
 * Account deletion deletes only files the person uploaded and nobody else
 * uses (audit NB-576; DECISIONS 2026-12-23, part 1), against a real Postgres.
 * Files go to a temporary local folder; no cloud storage.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-uploads-'));
const PUBLIC_DIR = path.join(ROOT, 'public');
const PRIVATE_DIR = path.join(ROOT, 'private');
process.env.UPLOAD_DIR = path.relative(process.cwd(), PUBLIC_DIR);
process.env.PRIVATE_UPLOAD_DIR = path.relative(process.cwd(), PRIVATE_DIR);
process.env.API_URL = 'http://api.uploads.test';
delete process.env.SUPABASE_URL;
delete process.env.R2_ACCOUNT_ID;

const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');
const { deleteStoredFiles } = require('../../lib/storedFiles');
const { storePrivateFile } = require('../../lib/privateFiles');
const { purgeRemovedContent } = require('../../lib/moderationRetention');
const ledger = require('../../lib/uploadLedger');

const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5a3d1d90000000049454e44ae426082', 'hex');
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const publicFile = (url) => fs.existsSync(path.join(PUBLIC_DIR, decodeURIComponent(url.split('/uploads/')[1])));
const privateFile = (ref) => fs.existsSync(path.join(PRIVATE_DIR, ...ref.replace('private:', '').split('/')));
const uploaderOf = async (url) => (await pool.query('SELECT owner_id FROM uploaded_files WHERE url = $1', [url])).rows[0]?.owner_id ?? null;

let app;
const users = [];
const conversations = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
async function upload(user) {
  const res = await request(app).post('/api/upload').set(auth(user)).attach('file', png, { filename: 'p.png', contentType: 'image/png' });
  expect(res.status).toBe(200);
  return res.body.url;
}
const post = async (user, url) => (await pool.query(
  "INSERT INTO posts (author_id, content, image_url) VALUES ($1, 'x', $2) RETURNING id", [user.id, url])).rows[0].id;
async function deleteAccount(user) {
  const res = await request(app).delete('/api/auth/me').set(auth(user)).send({ confirm: 'DELETE' });
  expect(res.body).toEqual({ success: true });
}

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use('/api/upload', require('../../routes/upload'));
  app.use('/api/auth', require('../../routes/auth'));
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM uploaded_files WHERE owner_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM conversations WHERE id = ANY($1::uuid[])', [conversations]);
  await pool.query('DELETE FROM products WHERE seller_id = ANY($1::uuid[])', [ids]);
  for (const id of ids) await deleteUser(id);
  fs.rmSync(ROOT, { recursive: true, force: true });
});

describe('deleting an account', () => {
  test("deletes the person's own photo and keeps one they only linked to", async () => {
    const victim = await newUser(); const attacker = await newUser();
    const theirs = await upload(victim); const mine = await upload(attacker);
    // Nothing of the victim's points at the photo: only the upload record protects it.
    await post(attacker, theirs); await post(attacker, mine);
    await deleteAccount(attacker);
    expect(publicFile(theirs)).toBe(true);
    expect(await uploaderOf(theirs)).toBe(victim.id);
    expect(publicFile(mine)).toBe(false);
    expect(await uploaderOf(mine)).toBeNull();
  });

  test.each(['product', 'website', 'post'])("keeps an own photo that another person's %s uses, and hands it over", async (kind) => {
    const uploader = await newUser(); const other = await newUser();
    const url = await upload(uploader);
    await post(uploader, url);
    if (kind === 'post') await post(other, `${url}?w=200`);
    if (kind === 'product') {
      await pool.query("INSERT INTO products (seller_id, title, price, images) VALUES ($1, 'Cup', 10, $2)", [other.id, JSON.stringify([url])]);
    }
    if (kind === 'website') {
      const { businessId } = await createPublicBusiness(other.id);
      await pool.query('UPDATE showrooms SET sections = $2 WHERE business_id = $1', [businessId, JSON.stringify([{ type: 'hero', image: url }])]);
    }
    await deleteAccount(uploader);
    expect(publicFile(url)).toBe(true);
    expect(await uploaderOf(url)).toBe(other.id);
  });

  test("the person's own shop does not keep their photo", async () => {
    const seller = await newUser();
    const url = await upload(seller);
    await pool.query('UPDATE user_profiles SET avatar_url = $2 WHERE user_id = $1', [seller.id, url]);
    await pool.query("INSERT INTO products (seller_id, title, price, images) VALUES ($1, 'Cup', 10, $2)", [seller.id, JSON.stringify([url])]);
    await deleteAccount(seller);
    expect(publicFile(url)).toBe(false);
  });

  test('keeps a photo that a reported post still needs as evidence', async () => {
    const author = await newUser(); const reporter = await newUser();
    const url = await upload(author);
    await pool.query('UPDATE user_profiles SET avatar_url = $2 WHERE user_id = $1', [author.id, url]);
    const id = await post(author, url);
    await pool.query("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'post', $2, 'spam')", [reporter.id, id]);
    await deleteAccount(author);
    expect(publicFile(url)).toBe(true);
    expect(await uploaderOf(url)).toBe(author.id);
  });

  test('a forwarded chat photo survives the person who forwarded it; an unshared one and identity documents go', async () => {
    const sender = await newUser(); const forwarder = await newUser();
    const { rows: [conv] } = await pool.query("INSERT INTO conversations (type, participant_ids) VALUES ('dm', $1) RETURNING id", [JSON.stringify([sender.id, forwarder.id])]);
    conversations.push(conv.id);
    const say = (user, ref) => pool.query("INSERT INTO messages (conversation_id, sender_id, content, type) VALUES ($1, $2, $3, 'image')", [conv.id, user.id, ref]);
    const original = await storePrivateFile(`messages/${conv.id}/${sender.id}`, png, 'image/png');
    const own = await storePrivateFile(`messages/${conv.id}/${forwarder.id}`, png, 'image/png');
    const identity = await storePrivateFile(`verification/${forwarder.id}`, png, 'image/png');
    await say(sender, original); await say(forwarder, original); await say(forwarder, own);
    await pool.query("INSERT INTO verification_requests (user_id, verification_type, selfie_url, id_document_url) VALUES ($1, 'personal', $2, $2)", [forwarder.id, identity]);
    await deleteAccount(forwarder);
    expect([original, own, identity].map(privateFile)).toEqual([true, false, false]);
  });

  test('looks for other uses without JIT compilation, which took seconds on larger tables', async () => {
    const user = await newUser();
    const url = await upload(user);
    const { filesInUse } = require('../../lib/fileUses');
    const { Client } = require('pg');
    const query = Client.prototype.query;
    const jit = [];
    jest.spyOn(Client.prototype, 'query').mockImplementation(async function (sql, ...rest) {
      if (String(sql?.text ?? sql).startsWith('WITH files')) jit.push((await query.call(this, 'SHOW jit')).rows[0].jit);
      return query.call(this, sql, ...rest);
    });
    expect((await filesInUse([url], user.id)).size).toBe(0);
    expect(jit).toEqual(['off']);
  });

  test('keeps files when it cannot tell whether someone else uses them', async () => {
    const user = await newUser();
    const url = await upload(user);
    jest.spyOn(require('../../lib/fileUses'), 'filesInUse').mockRejectedValue(new Error('down'));
    expect(await deleteStoredFiles([url], { ownerId: user.id })).toEqual({ deleted: 0, external: 0, failed: 1 });
    expect(publicFile(url)).toBe(true);
  });
});

test('the removed-content purge deletes a photo only when an author of that content uploaded it', async () => {
  const owner = await newUser(); const author = await newUser();
  const ownersPhoto = await upload(owner); const authorsPhoto = await upload(author);
  const ids = [await post(author, ownersPhoto), await post(author, authorsPhoto), await post(owner, authorsPhoto)];
  await pool.query("UPDATE posts SET removed_at = NOW() - INTERVAL '400 days', removal_reason = 'spam' WHERE id = ANY($1::uuid[])", [ids]);
  await purgeRemovedContent();
  expect((await pool.query('SELECT 1 FROM posts WHERE id = ANY($1::uuid[])', [ids])).rows).toHaveLength(0);
  expect(publicFile(ownersPhoto)).toBe(true);
  expect(publicFile(authorsPhoto)).toBe(false);
});

test('an upload whose uploader cannot be recorded fails and leaves no file', async () => {
  const user = await newUser();
  const before = fs.readdirSync(PUBLIC_DIR).length;
  await pool.query('ALTER TABLE uploaded_files RENAME TO uploaded_files_away');
  try {
    const res = await request(app).post('/api/upload').set(auth(user)).attach('file', png, { filename: 'p.png', contentType: 'image/png' });
    expect(res.status).toBe(500);
  } finally {
    await pool.query('ALTER TABLE uploaded_files_away RENAME TO uploaded_files');
  }
  expect(fs.readdirSync(PUBLIC_DIR)).toHaveLength(before);
});

describe('files uploaded before the record existed (migrate120, migrate131)', () => {
  test('one user: theirs; a shop photo linked by someone else: nobody\'s', async () => {
    const seller = await newUser(); const attacker = await newUser();
    const at = (name) => `http://api.uploads.test/uploads/${name}-${tag()}.png`;
    const shop = at('shop'); const linked = at('linked'); const hero = at('hero');
    await pool.query("INSERT INTO products (seller_id, title, price, images) VALUES ($1, 'Cup', 10, $2)", [seller.id, JSON.stringify([shop, linked])]);
    const { businessId } = await createPublicBusiness(seller.id);
    await pool.query('UPDATE showrooms SET sections = $2 WHERE business_id = $1',
      [businessId, JSON.stringify([{ image: `${hero}?v=2`, link: 'https://example.com/page' }])]);
    await post(attacker, linked);

    await require('../../db/migrate120')(pool);
    expect(await uploaderOf(linked)).toBe(attacker.id); // what migrate131 corrects
    await require('../../db/migrate131')(pool);
    await require('../../db/migrate131')(pool); // safe to run again
    expect(await uploaderOf(shop)).toBe(seller.id);
    expect(await uploaderOf(hero)).toBe(seller.id);
    expect(await uploaderOf(linked)).toBeNull();
    expect((await pool.query("SELECT 1 FROM uploaded_files WHERE url LIKE 'https://example.com%'")).rows).toHaveLength(0);
  });

  test('never changes a record made at upload', async () => {
    const uploader = await newUser(); const other = await newUser();
    const url = await upload(uploader);
    await post(other, url);
    await require('../../db/migrate131')(pool);
    expect(await uploaderOf(url)).toBe(uploader.id);
  });
});

test('a product photo copied from an open database is recorded as the seller\'s', async () => {
  const seller = await newUser();
  const url = 'http://api.uploads.test/uploads/imported.png';
  jest.spyOn(global, 'fetch').mockResolvedValue(new Response(png, { headers: { 'content-type': 'image/png' } }));
  jest.spyOn(require('../../middleware/upload'), 'uploadFile').mockResolvedValue(url);
  expect(await require('../../lib/productLookup').importProductImage('https://images.openfoodfacts.org/a.png', seller.id)).toBe(url);
  expect(await uploaderOf(url)).toBe(seller.id);
});

test('the ledger ignores query strings and keeps the first uploader', async () => {
  const a = await newUser(); const b = await newUser();
  const url = `http://api.uploads.test/uploads/${tag()}.png`;
  await ledger.recordUpload(a.id, `${url}?demo_asset=1`, 'image/png', 1);
  await ledger.recordUpload(b.id, url, 'image/png', 1);
  expect(await uploaderOf(url)).toBe(a.id);
  expect(await ledger.ownUpload(b.id, url)).toBeNull();
});
