/**
 * Real screens for the feature clip "Try it first" (scenes/try.html), LOCAL
 * stack only: look around as a guest without an account, switch the app to
 * Amharic in Settings, and let the
 * Page guide show a page step by step.
 * Each step saves stills to shots/t-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-try.mjs
 *   node scripts/promo/real/capture-try.mjs t-guest,t-lang2   # only these
 * PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 *
 * Left out on purpose (DECISIONS 2026-12-22, Feature clips):
 * - Try demo: the Demo workspace needs its own private Supabase storage
 *   project, so the backend refuses to start Demo on the local stack.
 * - Install as an app: the browser's own menu, which cannot be filmed.
 * - The AI chat: no AI provider on the local stack, and answers are not faked.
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

try {
  // ── 1 · No account needed: explore as a guest ──
  await step('t-guest', () => cap.guest(), async (page, S) => {
    await page.goto(`${WEB}/`, { waitUntil: 'networkidle' });
    await settle(page, 1200);
    await spotTap(page, S, 'a', 'guest', visible(page.getByRole('link', { name: 'Or explore as a guest' })), 'nearest');
    await page.waitForURL(/\/feed/, { timeout: 30000 });
    await settle(page, 2500);
    await cap.snap(page, S, 'b');
    // Scroll the public businesses a little, then open one.
    await smoothScroll(page, 520, 700);
    await settle(page, 1200);
    await cap.snap(page, S, 'c');
    await smoothScroll(page, 560, 700);
    await settle(page, 1200);
    await controls(page, 'guest feed');
    const visit = visible(page.getByRole('link', { name: /^Visit/ }).or(page.getByRole('button', { name: /^Visit/ })));
    await spotTap(page, S, 'd', 'visit', visit);
    // A guest is offered to join first; "Continue as guest" opens the business anyway.
    await page.waitForTimeout(900);
    await spotTap(page, S, 'e', 'continue', visible(page.getByRole('button', { name: /Continue as guest/ }).or(page.getByRole('link', { name: /Continue as guest/ }))), 'nearest');
    await page.waitForURL(/\/showroom/, { timeout: 30000 });
    await cap.snap(page, S, 'f', { wait: 2500 });
    await smoothScroll(page, 500, 700);
    await cap.snap(page, S, 'g', { wait: 800 });
  });

  // ── 2 · Amharic in one tap, from Settings (the landing page's own EN ⇄ አማ switch is not
  //    filmed: its words have no Amharic yet, so little on the screen would change) ──
  await step('t-lang2', () => cap.page(d.abebe), async (page, S) => {
    // Settings in the phone's bottom bar opens a sheet with Language in it.
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await spotTap(page, S, 'a', 'settings', visible(page.getByRole('button', { name: 'Settings', exact: true }).or(page.getByRole('link', { name: 'Settings', exact: true }))), 'nearest');
    await page.waitForTimeout(900);
    await controls(page, 'settings sheet');
    const row = visible(page.getByRole('button', { name: /Language/ }).or(page.getByRole('menuitem', { name: /Language/ })));
    await spotTap(page, S, 'a2', 'row', row, 'nearest');
    await page.waitForTimeout(900);
    await controls(page, 'language picker');
    const am = visible(page.getByRole('button', { name: /አማርኛ/ }).or(page.getByRole('radio', { name: /አማርኛ/ })).or(page.getByRole('option', { name: /አማርኛ/ })));
    await spotTap(page, S, 'b', 'am', am, 'nearest');
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    // Back to the feed, now in Amharic.
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'd', { wait: 2000 });
  });

  // ── 3 · The Page guide shows each page step by step ──
  await step('t-guide', () => cap.page(d.abebe), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    // Promo captures hide the guide button; this step is about it, so it shows again.
    // (more specific than the promo hide rule, so it wins)
    await page.addStyleTag({ content: 'html body button[data-floating-launcher][aria-label="Page guide"]{display:flex!important}' });
    await settle(page, 1500);
    await spotTap(page, S, 'a', 'open', visible(page.getByRole('button', { name: 'Page guide' })), 'nearest');
    await page.waitForTimeout(1200);
    await controls(page, 'guide open');
    const next = () => visible(page.getByRole('button', { name: /^(Next|Continue)/ }));
    for (let k = 0; k < 3; k += 1) {
      if (!(await next().count())) break;
      await spotTap(page, S, `b${k + 1}`, `next${k + 1}`, next(), 'nearest');
      await page.waitForTimeout(1000);
    }
    await controls(page, 'guide end');
    const done = visible(page.getByRole('button', { name: /^(Done|Finish|Close|Skip|End)/ }));
    await spotTap(page, S, 'c', 'done', done, 'nearest');
    await settle(page, 800);
    await cap.snap(page, S, 'd');
  });
} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
