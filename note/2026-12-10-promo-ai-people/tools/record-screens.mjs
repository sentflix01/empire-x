/**
 * Records the real app screens for the promo (LOCAL stack only), one short
 * phone-size clip per scene, with demo data from seed.mjs:
 *   s2-studio   Selam edits her café website in Studio
 *   s3-offer    Selam posts today's offer to the feed
 *   s4-feed     Abel scrolls his feed and sees the offer
 *   s5-react    Abel taps the reaction button and picks 👏
 *   s6-order    Abel opens Selam Café and orders a macchiato
 *   s7-notify   Selam sees the new order
 * Output: <out>/<scene>.mp4 (Chromium screencast, encoded with ffmpeg) plus a still per scene.
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node ../note/2026-12-10-promo-ai-people/tools/record-screens.mjs <out-dir>
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { seed, signIn } from './seed.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const { chromium, devices } = createRequire(path.join(root, 'frontend-next/package.json'))('playwright');
const WEB = 'http://localhost:3002';
const OUT = path.resolve(process.argv[2] || 'screens-raw');
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
fs.mkdirSync(OUT, { recursive: true });

// Hide what a real phone wouldn't show in a promo: the help/AI bubbles, the
// Next.js dev badge, and the "Enable notifications" prompt.
const CLEAN = `
  try { localStorage.setItem('nodbusiness_push_banner_dismissed', '1'); } catch {}
  const css = 'button[aria-label="Page guide"],button[aria-label="Nodbusiness AI"],nextjs-portal{display:none!important}';
  const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s); };
  if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
`;
// iPhone 13 at its full 390×844 screen (the app installed, no browser bars),
// so recordings match the phone screen in the video frame.
const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } };

/**
 * Next.js refuses to optimise images from localhost (a security default), so
 * on the LOCAL stack photos uploaded to http://localhost:3001 would not show.
 * On production they come from HTTPS storage and are optimised normally.
 * For the recordings, answer those optimiser requests with the original file.
 */
async function serveLocalImages(ctx) {
  await ctx.route(/\/_next\/image\?/, async (route) => {
    const src = new URL(route.request().url()).searchParams.get('url') || '';
    if (!/^http:\/\/localhost:3001\/uploads\//.test(src)) return route.continue();
    const res = await fetch(src);
    if (!res.ok) return route.continue();
    await route.fulfill({ status: 200, contentType: res.headers.get('content-type') || 'image/jpeg', body: Buffer.from(await res.arrayBuffer()) });
  });
}
const SIZE = { width: PHONE.viewport.width * 2, height: PHONE.viewport.height * 2 };

const d = await seed();
const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
const log = [];

/** Signs in off camera, then records `fn` in a fresh page of the same session. */
async function scene(name, user, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  const state = await (async () => {
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(CLEAN);
    const p = await ctx.newPage();
    await signIn(p, WEB, user.email, d.pw);
    const s = await ctx.storageState();
    await ctx.close();
    return s;
  })();
  const ctx = await browser.newContext({ ...PHONE, storageState: state });
  await ctx.addInitScript(CLEAN);
  await serveLocalImages(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Chromium's own screencast (frames with timestamps), encoded by the system
  // ffmpeg: no Playwright video add-on needed.
  const frameDir = path.join(OUT, `.frames-${name}`);
  fs.rmSync(frameDir, { recursive: true, force: true });
  fs.mkdirSync(frameDir, { recursive: true });
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(frameDir, `${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: SIZE.width, maxHeight: SIZE.height, everyNthFrame: 1 });
  const started = Date.now();
  try {
    await fn(page);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  } catch (e) {
    errors.push(`scene failed: ${e.message.split('\n')[0]}`);
    await page.screenshot({ path: path.join(OUT, `${name}-FAILED.png`) }).catch(() => {});
  }
  await cdp.send('Page.stopScreencast').catch(() => {});
  await ctx.close();
  // Frames arrive only when the screen changes: hold each one until the next.
  if (frames.length) {
    const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, ((frames[i + 1]?.t ?? f.t + 0.5) - f.t)).toFixed(3)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`;
    fs.writeFileSync(path.join(frameDir, 'list.txt'), list);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(frameDir, 'list.txt'),
      '-vf', `fps=30,scale=${SIZE.width}:${SIZE.height}:force_original_aspect_ratio=decrease,pad=${SIZE.width}:${SIZE.height}:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p`,
      '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', path.join(OUT, `${name}.mp4`)]);
  } else errors.push('no frames captured');
  fs.rmSync(frameDir, { recursive: true, force: true });
  log.push({ scene: name, seconds: ((Date.now() - started) / 1000).toFixed(1), errors });
}
const pause = (page, ms) => page.waitForTimeout(ms);
const typeSlowly = async (loc, text) => { await loc.click(); await loc.pressSequentially(text, { delay: 55 }); };

try {
  // ── Selam edits her website ─────────────────────────────────────────────
  await scene('s2-studio', d.owner, async (page) => {
    await page.goto(`${WEB}/showroom/create?edit=${d.site.id}`, { waitUntil: 'networkidle' });
    const line = page.getByLabel('One line about you').first();
    await line.waitFor({ timeout: 20000 });
    await pause(page, 800);
    await line.fill('');
    await typeSlowly(line, 'The best macchiato in Bole ☕');
    await pause(page, 600);
    await page.getByRole('tab', { name: /Preview/ }).click().catch(() => {});
    await pause(page, 2200);
  });

  // ── Selam posts today's offer ───────────────────────────────────────────
  await scene('s3-offer', d.owner, async (page) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    const box = page.getByPlaceholder("What's happening?").first();
    await box.waitFor({ timeout: 20000 });
    await pause(page, 700);
    await box.click();
    const editor = page.getByPlaceholder("What's happening?").first();
    await typeSlowly(editor, 'Today at Selam Café: 2 macchiatos for 80 ETB ☕☕ 7–10 am');
    const file = page.locator('input[type="file"]').first();
    await file.setInputFiles(path.join(root, 'backend/uploads/promo-kit/offer.jpg'));
    // Post only once the photo has uploaded and its preview shows.
    await page.locator('img[src*="/uploads/"], img[src^="blob:"]').first().waitFor({ timeout: 15000 });
    await pause(page, 1500);
    await page.getByRole('button', { name: /^(Post|Share|Publish)$/i }).first().click();
    await pause(page, 2500);
  });

  // ── Abel sees it in his feed ────────────────────────────────────────────
  await scene('s4-feed', d.buyer, async (page) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await page.getByText(/2 macchiatos for 80 ETB/).first().waitFor({ timeout: 20000 });
    await pause(page, 600);
    await page.getByText(/2 macchiatos for 80 ETB/).first().evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await pause(page, 3000);
  });

  // ── Abel reacts 👏 ──────────────────────────────────────────────────────
  await scene('s5-react', d.buyer, async (page) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await page.getByText(/2 macchiatos for 80 ETB/).first().waitFor({ timeout: 20000 });
    const btn = page.getByRole('button', { name: /React to Selam Tesfaye’s post/ }).first();
    await page.getByText(/2 macchiatos for 80 ETB/).first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await pause(page, 900);
    await btn.tap();
    const row = page.getByRole('dialog', { name: 'Choose a reaction' });
    await row.waitFor({ timeout: 5000 });
    await pause(page, 1200);
    await row.getByRole('button', { name: 'Clap' }).tap();
    await pause(page, 2200);
  });

  // ── Abel orders a macchiato from Selam Café ─────────────────────────────
  await scene('s6-order', d.buyer, async (page) => {
    await page.goto(`${WEB}/showroom/${d.site.slug}`, { waitUntil: 'networkidle' });
    await pause(page, 1200);
    await page.getByText('Macchiato', { exact: true }).first().scrollIntoViewIfNeeded();
    await pause(page, 800);
    await page.getByRole('button', { name: /^Order( Macchiato)?$/ }).first().tap();
    await pause(page, 1800);
    const qty = page.getByLabel('Quantity').first();
    await qty.click();
    await qty.press('ControlOrMeta+a');
    await qty.pressSequentially('2', { delay: 120 });
    await pause(page, 900);
    await page.getByRole('button', { name: 'Continue' }).tap();
    await pause(page, 2000);
    await page.getByLabel('Phone').first().pressSequentially('+251 900 000 000', { delay: 40 });
    await page.getByLabel(/Note to seller/).first().pressSequentially('Two macchiatos at 8 am, please', { delay: 40 });
    await pause(page, 500);
    const place = page.getByRole('button', { name: /^Place order/ }).first();
    await place.scrollIntoViewIfNeeded();
    await pause(page, 700);
    await place.tap();
    await pause(page, 3000);
    await pause(page, 2500);
  });

  // ── Selam sees the order ────────────────────────────────────────────────
  await scene('s7-notify', d.owner, async (page) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await pause(page, 1000);
    await page.getByRole('link', { name: /Notifications/i }).first().tap().catch(async () => {
      await page.getByRole('button', { name: /Notifications/i }).first().tap();
    });
    await pause(page, 3500);
  });
} finally {
  await browser.close();
  await d.cleanup();
}
for (const l of log) console.log(`${l.errors.length ? 'FAIL' : 'ok  '} ${l.scene} (${l.seconds}s)${l.errors.length ? ' — ' + l.errors.join(' | ') : ''}`);
