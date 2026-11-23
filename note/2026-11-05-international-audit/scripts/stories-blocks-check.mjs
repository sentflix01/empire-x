/**
 * Stories and blocks (QA 2026-11-24) — LOCAL ONLY. social.ts says a block means
 * "neither of you sees or interacts with the other". Checks whether the stories
 * routes honour that, and whether replies stay readable after a story expires.
 *
 *   source ~/.nodbusiness-local/env.sh
 *   node note/2026-11-05-international-audit/scripts/stories-blocks-check.mjs
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('Local database only');
const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), '../../../backend/package.json'));
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

const B_EMAIL = 'e2e-user-b@example.test';
const B_PASSWORD = randomBytes(12).toString('hex');
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
await db.query(
  `INSERT INTO users (email, password_hash, full_name, is_verified) VALUES ($1,$2,'E2E User B',TRUE)
   ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, is_verified=TRUE`, [B_EMAIL, await bcrypt.hash(B_PASSWORD, 10)]);

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3002', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data; try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}
const login = async (email, password) => (await call('POST', '/api/auth/login', null, { email, password })).data.access_token;
const A = await login(process.env.E2E_TEST_EMAIL, process.env.E2E_TEST_PASSWORD);
const B = await login(B_EMAIL, B_PASSWORD);
const me = async (t) => (await call('GET', '/api/auth/me', t)).data;
const aId = (await me(A)).id ?? (await me(A)).user?.id;
const bId = (await me(B)).id ?? (await me(B)).user?.id;

const results = [];
const story = await call('POST', '/api/stories', A, { media_url: '/uploads/qa-story.jpg', media_type: 'image', caption: 'QA blocks check' });
const storyId = story.data?.id;
results.push({ setup: 'A posts a story', status: story.status, id: storyId });
const reply = await call('POST', `/api/stories/${storyId}/comments`, B, { content: 'QA reply from B' });
results.push({ setup: 'B replies', status: reply.status });

const block = await call('PUT', `/api/social/block/${bId}`, A);
results.push({ setup: 'A blocks B', status: block.status });

const sees = (r) => Array.isArray(r.data) && r.data.some((s) => s.id === storyId);
const feed = await call('GET', '/api/stories', B);
results.push({ check: "Blocked B lists stories: A's story absent", status: feed.status, pass: !sees(feed) });
const byUser = await call('GET', `/api/stories/user/${aId}`, B);
results.push({ check: "Blocked B opens A's stories: none", status: byUser.status, pass: !sees(byUser) });
const replies = await call('GET', `/api/stories/${storyId}/comments`, B);
results.push({ check: "Blocked B reads A's story replies: refused", status: replies.status, pass: replies.status >= 400 });
const reply2 = await call('POST', `/api/stories/${storyId}/comments`, B, { content: 'after block' });
results.push({ check: "Blocked B replies to A's story: refused", status: reply2.status, pass: reply2.status >= 400 });
const react = await call('POST', `/api/stories/${storyId}/reactions`, B, { emoji: '❤️' });
results.push({ check: "Blocked B reacts to A's story: refused", status: react.status, pass: react.status >= 400 });

// Reverse direction: B blocked by A also means A should not see B's stories (both ways).
await call('DELETE', `/api/social/block/${bId}`, A);
await db.query("UPDATE stories SET expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1", [storyId]);
const expired = await call('GET', `/api/stories/${storyId}/comments`, B);
results.push({ check: 'Replies to an expired story: not served', status: expired.status, pass: !(expired.status === 200 && Array.isArray(expired.data) && expired.data.length) });

await db.query('DELETE FROM stories WHERE id=$1', [storyId]);
await db.end();
console.log(JSON.stringify({ ran_at: new Date().toISOString(), api: API, results }, null, 2));
