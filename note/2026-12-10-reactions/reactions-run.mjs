/**
 * Real-stack check (owner, 17 Nov 2026): the emoji row pops up from the
 * reaction button (hover with a mouse, or click/tap) on posts and comments,
 * and the ⋯ menus no longer hold it. LOCAL stack only.
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node ../note/2026-12-10-reactions/reactions-run.mjs <screenshot-dir>
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const fe = createRequire(path.join(root, 'frontend-next/package.json'));
const be = createRequire(path.join(root, 'backend/package.json'));
const { chromium, devices } = fe('playwright');
const { Pool } = be('pg');
const bcrypt = be('bcryptjs');
const AXE = fe.resolve('axe-core/axe.min.js');
const WEB = 'http://localhost:3002';
// The current terms version, so the sign-in gate (date of birth, terms) is already done.
const TERMS_VERSION = /TERMS_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'backend/lib/legalVersions.ts'), 'utf8'))[1];
const OUT = process.argv[2] || '/tmp/reactions-run';
fs.mkdirSync(OUT, { recursive: true });
if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '')) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const results = [];
const check = (name, ok, detail = '') => results.push({ check: name, ok: Boolean(ok), detail: String(detail).slice(0, 300) });
const tag = crypto.randomBytes(3).toString('hex');
const pw = `React-${crypto.randomBytes(8).toString('hex')}`;
const mk = async (name) => {
  const { rows: [u] } = await pool.query(`INSERT INTO users (email,password_hash,full_name,provider,is_verified,is_demo,is_seed,birth_year,age_confirmed_at,terms_version_accepted,terms_accepted_at) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE,1990,NOW(),$4,NOW()) RETURNING id, email`, [`${name.toLowerCase()}-${tag}@example.test`, await bcrypt.hash(pw, 10), name, TERMS_VERSION]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, name]);
  return u;
};
const viewer = await mk('Viewer');
const author = await mk('Mewacho');
await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [viewer.id, author.id]);
const { rows: [post] } = await pool.query(`INSERT INTO posts (author_id, author_name, content, post_type) VALUES ($1,'Mewacho',$2,'text') RETURNING id`, [author.id, `Ras hotel vibes ${tag}`]);
await pool.query(`INSERT INTO comments (post_id, author_id, author_name, content) VALUES ($1,$2,'Mewacho','Great place!')`, [post.id, author.id]);

const signIn = async (page) => {
  await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel(/email/i).first().fill(viewer.email);
  await page.getByLabel(/^password/i).first().fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((x) => !x.pathname.startsWith('/login'), { timeout: 20000 });
  await page.goto(`${WEB}/feed?post=${post.id}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.getByText(`Ras hotel vibes ${tag}`).first().waitFor({ timeout: 20000 }).catch(() => {});
};
const myReaction = async () => (await pool.query('SELECT reaction FROM likes WHERE user_id=$1 AND target_id=$2 AND target_type=$3', [viewer.id, post.id, 'post']).catch(() => ({ rows: [] }))).rows[0]?.reaction ?? null;

const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
try {
  // ── Computer: hover opens the row ───────────────────────────────────────
  const desk = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  desk.on('pageerror', (e) => errors.push(e.message));
  await signIn(desk);
  await desk.screenshot({ path: path.join(OUT, '0-after-signin.png') });
  const button = desk.getByRole('button', { name: /React to Mewacho’s post/ }).first();
  await button.waitFor({ timeout: 15000 }).catch(() => {});
  check('Post has the reaction button', await button.isVisible().catch(() => false), desk.url());
  await button.hover();
  const dialog = desk.getByRole('dialog', { name: 'Choose a reaction' });
  check('Hovering the button pops the emojis up', await dialog.waitFor({ timeout: 3000 }).then(() => true).catch(() => false));
  await desk.waitForTimeout(500);
  await desk.screenshot({ path: path.join(OUT, '1-hover-emojis.png') });
  await dialog.getByRole('button', { name: 'Clap' }).click();
  await desk.waitForTimeout(1200);
  check('Picking 👏 saves it', (await myReaction()) === '👏', await myReaction());
  check('The button shows 👏 afterwards', /your reaction: 👏/.test(await button.getAttribute('aria-label') ?? ''), await button.getAttribute('aria-label'));
  await desk.reload({ waitUntil: 'networkidle' });
  check('Still 👏 after reload', /your reaction: 👏/.test(await desk.getByRole('button', { name: /React to Mewacho’s post/ }).first().getAttribute('aria-label') ?? ''));
  await desk.getByRole('button', { name: 'More options for this post' }).first().click();
  await desk.waitForTimeout(400);
  check('The ⋯ menu no longer holds the emojis', (await desk.getByRole('group', { name: 'Reactions' }).count()) === 0);
  await desk.screenshot({ path: path.join(OUT, '2-more-menu.png') });
  await desk.keyboard.press('Escape');

  // Comment: click opens the row
  await desk.getByRole('button', { name: /View comments/ }).first().click();
  const cButton = desk.getByRole('button', { name: /React to Mewacho’s comment/ }).first();
  await cButton.click();
  const cDialog = desk.getByRole('dialog', { name: 'Choose a reaction' });
  check('Clicking a comment’s reaction button pops the emojis up', await cDialog.waitFor({ timeout: 3000 }).then(() => true).catch(() => false));
  await desk.addScriptTag({ path: AXE });
  const violations = await desk.evaluate(async () => {
    // @ts-expect-error injected
    const r = await window.axe.run('[role="dialog"]', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
    return r.violations.map((v) => v.id);
  });
  check('No accessibility problems in the emoji row (axe)', violations.length === 0, violations.join(', '));
  await desk.screenshot({ path: path.join(OUT, '3-comment-emojis.png') });
  await cDialog.getByRole('button', { name: /laugh|Haha|😂/i }).first().click();
  await desk.waitForTimeout(1200);
  const { rows: [cr] } = await pool.query('SELECT cr.reaction FROM comment_reactions cr JOIN comments c ON c.id=cr.comment_id WHERE c.post_id=$1 AND cr.user_id=$2', [post.id, viewer.id]);
  check('Picking 😂 on the comment saves it', cr?.reaction === '😂', cr?.reaction);
  check('No page errors (computer)', errors.length === 0, errors.join(' | '));

  // ── Phone: tap opens the row ────────────────────────────────────────────
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const mob = await phone.newPage();
  await signIn(mob);
  await mob.getByRole('button', { name: /React to Mewacho’s post/ }).first().tap();
  const mDialog = mob.getByRole('dialog', { name: 'Choose a reaction' });
  check('Tapping the button on a phone pops the emojis up', await mDialog.waitFor({ timeout: 3000 }).then(() => true).catch(() => false));
  await mob.waitForTimeout(500); // let the pop-up finish fading in
  await mob.screenshot({ path: path.join(OUT, '4-phone-emojis.png') });
  await mDialog.getByRole('button', { name: 'Remove reaction' }).tap();
  await mob.waitForTimeout(1200);
  check('"Remove reaction" removes it', (await myReaction()) === null, await myReaction());
} finally {
  await browser.close();
  await pool.query('DELETE FROM users WHERE id = ANY($1)', [[viewer.id, author.id]]);
  await pool.end();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.check}${r.detail ? ` — ${r.detail}` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
