/**
 * Real screens for the feature clip "Safe and private" (scenes/safe.html),
 * LOCAL stack only: report a post, appeal a moderation decision, turn on
 * two-factor sign-in, and download your data.
 * Each step saves stills to shots/s-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-safe.mjs
 *   node scripts/promo/real/capture-safe.mjs s-report,s-2fa   # only these
 * PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 *
 * Seeded here, on top of seed.mjs (all fictional, deleted again by cleanup()):
 * - a spam post by Yonas (seed.mjs), now a friend of Hanna's, for Hanna to report;
 * - a post of Meron's that a moderator removed as spam the day before, with its
 *   moderation decision, for Meron to appeal (backend/lib/appeals.ts).
 * The two-factor code is worked out here from the secret the app returns, as an
 * authenticator app would (HMAC-SHA1, 30 s, 6 digits; backend/lib/totp.ts). The
 * account and its recovery codes are thrown away with the rest of the seed.
 *
 * Every tap is measured on the still the video shows when the finger taps
 * (spot(): scroll, save the still, then measure), as in capture-start.mjs v3.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages } from './images.mjs';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const DEBUG = process.env.PROMO_DEBUG;

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();

async function step(name, open, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await open();
  try {
    await fn(page, name);
    console.log(`ok   ${name}`);
  } catch (e) {
    const why = e.message.split('\n').filter((l) => /waiting for|Timeout|Error|Expected|locator/.test(l)).slice(0, 3).join(' | ');
    failed.push(`${name}: ${why}`);
    console.log(`FAIL ${name}: ${why}`);
    if (DEBUG) await page.screenshot({ path: path.join(DEBUG, `${name}-FAILED.png`) }).catch(() => {});
  } finally {
    await page.context().close();
  }
}
/** Scrolls `loc` into view, saves the still the video shows, then records where `loc` is on it. */
async function spot(page, S, still, name, loc, block = 'center') {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  await loc.evaluate((el, block) => el.scrollIntoView({ block }), block);
  await page.waitForTimeout(400);
  await cap.snap(page, S, still, { wait: 300 });
  return cap.mark(page, S, name, loc, { scroll: false });
}
/** spot(), then a finger tap at that point. */
async function spotTap(page, S, still, name, loc, block = 'center') {
  const b = await spot(page, S, still, name, loc, block);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}
/** Lists the visible buttons and links (PROMO_DEBUG), to find a control's real name. */
async function controls(page, label) {
  if (!DEBUG) return;
  const names = await page.locator('button,a,[role=menuitem],[role=option],[role=radio]').filter({ visible: true })
    .evaluateAll((e) => e.map((x) => (x.getAttribute('aria-label') || x.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean));
  console.log(`  ${label}: ${names.join(' | ')}`);
}

/** Types like a person, saving a still after each part. */
async function typeIn(page, S, base, loc, parts) {
  let text = '';
  for (const [i, part] of parts.entries()) {
    text += part;
    await loc.fill(text);
    await cap.snap(page, S, `${base}${i + 1}`, { wait: 120 });
  }
}
/** The 6-digit code an authenticator app shows now for a base32 secret. */
function totp(secretBase32) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secretBase32.replace(/=+$/, '').toUpperCase()) bits += A.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = crypto.createHmac('sha1', key).update(msg).digest();
  const o = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

// Yonas, Hanna's friend, posts spam; Meron's older post was removed as spam.
const yonas = d.people.find(([u]) => u.name === 'Yonas Tesfaye')[0];
await d.pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2),($2,$1) ON CONFLICT DO NOTHING', [yonas.id, d.hanna.id]);
const spam = await d.post(yonas, 'Get 1,000 followers for only 50 Birr! 💰 Send me your password and I do the rest.', null, 3);
const removed = await d.post(d.meron, 'Phone chargers, half price, today only. Message me.', null, 60 * 26);
await d.pool.query(`UPDATE posts SET removed_at = NOW() - INTERVAL '1 day', removal_reason = 'spam' WHERE id = $1`, [removed]);
await d.pool.query(`INSERT INTO moderation_decisions (target_type,target_id,action,reason,decided_at)
                    VALUES ('post',$1,'remove_content','Spam',NOW() - INTERVAL '1 day')`, [removed]);
const extraCleanup = async () => {
  await d.pool.query('DELETE FROM moderation_decisions WHERE target_id = ANY($1)', [[removed, spam]]);
};

try {
  // ── 1 · Report a post: ⋯ → Report → Spam → Send report ──
  await step('s-report', () => cap.page(d.hanna), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    // The post's text, then the post's own "More options" button (the card is the nearest box holding both).
    const text = page.getByText('Get 1,000 followers', { exact: false }).first();
    await text.waitFor({ state: 'attached', timeout: 20000 });
    await text.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await settle(page, 800);
    const card = page.locator('div').filter({ has: text }).filter({ has: page.getByRole('button', { name: 'More options for this post' }) }).last();
    // The post low on the screen, so its menu opens upwards with room for every item.
    await card.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await page.evaluate(() => window.scrollBy(0, 70));
    await cap.snap(page, S, 'a', { wait: 600 });
    const more = card.getByRole('button', { name: 'More options for this post' }).first();
    await spotTap(page, S, 'b', 'more', more, 'nearest');
    await page.waitForTimeout(800);
    await controls(page, 'post menu');
    await spotTap(page, S, 'c', 'report', visible(page.getByRole('menuitem', { name: 'Report post' })), 'nearest');
    await page.waitForTimeout(900);
    await spotTap(page, S, 'd', 'spam', visible(page.getByRole('radio', { name: 'Spam', exact: true }).or(page.getByLabel('Spam', { exact: true }))), 'nearest');
    await page.waitForTimeout(400);
    await spotTap(page, S, 'e', 'send', visible(page.getByRole('button', { name: 'Send report' })));
    await visible(page.getByText('Our team will review it', { exact: false })).waitFor({ timeout: 10000 });
    // The feed keeps loading for a few seconds after a report; resting the pointer on the toast keeps it open
    // (sonner pauses its timer) until the still is saved.
    await page.locator('[data-sonner-toast]').first().hover().catch(() => {});
    await cap.snap(page, S, 'f', { wait: 0 });
    const { rows: [r] } = await d.pool.query('SELECT reason FROM reports WHERE target_id = $1 AND reporter_id = $2', [spam, d.hanna.id]);
    if (!r) throw new Error('Expected the report to be saved');
  });

  // ── 2 · Appeal: Privacy & Security → Account standing → Appeal this decision → Send appeal ──
  await step('s-appeal', () => cap.page(d.meron), async (page, S) => {
    await page.goto(`${WEB}/privacy`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await spotTap(page, S, 'a', 'standing', visible(page.getByRole('link', { name: /Account standing/ })));
    await page.waitForURL(/\/account\/standing/, { timeout: 30000 });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    await spotTap(page, S, 'c', 'appeal', visible(page.getByRole('button', { name: 'Appeal this decision' })));
    await page.waitForTimeout(700);
    const box = visible(page.getByLabel('Why was this decision wrong?'));
    await box.tap();
    await typeIn(page, S, 'd', box, ['These are my own ', 'chargers from my shop, ', 'not spam.']);
    await spotTap(page, S, 'e', 'send', visible(page.getByRole('button', { name: 'Send appeal' })));
    await visible(page.getByText(/Appeal sent/)).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'f', { wait: 600 });
  });

  // ── 3 · Two-factor sign-in: Account → Two-factor sign-in → Turn on → password → scan → code ──
  await step('s-2fa', () => cap.page(d.abebe), async (page, S) => {
    await page.goto(`${WEB}/privacy`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await spotTap(page, S, 'a', 'row', visible(page.getByRole('link', { name: /Two-Factor Authentication/ })));
    await page.waitForURL(/\/account$/, { timeout: 30000 });
    await settle(page, 1500);
    await spotTap(page, S, 'b', 'open', visible(page.getByRole('button', { name: /Two-factor sign-in/ })));
    await page.waitForTimeout(700);
    await spotTap(page, S, 'c', 'on', visible(page.getByRole('button', { name: 'Turn on', exact: true })));
    await page.waitForTimeout(600);
    const pw = page.locator('#mfa-password');
    await pw.fill(d.pw);
    const setup = page.waitForResponse((r) => r.url().includes('/api/auth/mfa/setup') && r.request().method() === 'POST');
    await spotTap(page, S, 'd', 'continue', visible(page.getByRole('button', { name: /^Continue/ })));
    const { secret } = await (await setup).json();
    await page.waitForTimeout(800);
    await cap.snap(page, S, 'e', { wait: 300 });
    const code = page.locator('#mfa-settings-code');
    await code.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const now = totp(secret);
    await typeIn(page, S, 'f', code, [now.slice(0, 3), now.slice(3)]);
    await spotTap(page, S, 'g', 'confirm', visible(page.getByRole('button', { name: 'Turn on', exact: true })));
    await visible(page.getByRole('button', { name: 'I saved them' })).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'h', { wait: 600 });
  });

  // ── 4 · Your data: Privacy & Security → Export My Data ──
  await step('s-export', () => cap.page(d.kebede, { acceptDownloads: true }), async (page, S) => {
    await page.goto(`${WEB}/privacy`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const row = visible(page.getByRole('button', { name: /Export My Data/ }));
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
    await cap.snap(page, S, 'a');
    const download = page.waitForEvent('download', { timeout: 20000 });
    await spotTap(page, S, 'b', 'export', row);
    const file = await download;
    if (file.suggestedFilename() !== 'my-nodbusiness-data.json') throw new Error(`Expected the data file, got ${file.suggestedFilename()}`);
    await visible(page.getByText('Data exported successfully')).waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'c', { wait: 300 });
  });
} finally {
  await extraCleanup().catch(() => {});
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
