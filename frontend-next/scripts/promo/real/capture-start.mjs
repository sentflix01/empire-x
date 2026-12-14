/**
 * Real screens for video 1, "Get started" (scenes/start.html), LOCAL stack
 * only. A brand-new person, Liya, signs up for real (the 6-digit code is read
 * from the local backend's log), scrolls the For You and Business feeds (at
 * least 8 people and 8 businesses, from seed.mjs), fills in her personal
 * profile with a YouTube link, creates her business and a website whose
 * Video section plays a free-licence film, and finds it in the Business feed.
 * Each step saves stills to shots/s-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-start.mjs
 *   node scripts/promo/real/capture-start.mjs s-profile,s-biz   # only these (sign-up always runs)
 * Liya is created by the sign-up step, so it runs every time. PROMO_DEBUG=<folder> keeps a screenshot of a
 * step that fails.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages, IMG_FILE } from './images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
const DEBUG = process.env.PROMO_DEBUG;
const LOG = path.join(os.homedir(), '.nodbusiness-local', 'backend.log');

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();
const btn = (page, name, exact = true) => visible(page.getByRole('button', { name, exact }));
const liya = { email: `liya.${d.tag}@example.com`, pw: `Promo-${d.tag}-Liya!`, name: 'Liya Tesfaye' };

/** Types like a person, saving a still after each part (typing shows as growing text). */
async function typeIn(page, S, base, loc, parts) {
  let text = '';
  for (const [i, part] of parts.entries()) {
    text += part;
    await loc.fill(text);
    await cap.snap(page, S, `${base}${i + 1}`, { wait: 120 });
  }
}
/** The 6-digit code the local backend printed for `email`. */
async function otpFor(email) {
  for (let i = 0; i < 40; i++) {
    const m = [...fs.readFileSync(LOG, 'utf8').matchAll(new RegExp(`DEV OTP for ${email.replace(/[.+]/g, '\\$&')}: (\\d{6})`, 'g'))].pop();
    if (m) return m[1];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no code for ${email} in ${LOG}`);
}
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
async function step(name, open, fn) {
  // Sign-up always runs: every later step uses the account it creates.
  if (ONLY && name !== 's-signup' && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await open();
  try {
    await fn(page, name);
    console.log(`ok   ${name}`);
  } catch (e) {
    failed.push(`${name}: ${e.message.split('\n')[0]}`);
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
    if (DEBUG) await page.screenshot({ path: path.join(DEBUG, `${name}-FAILED.png`) }).catch(() => {});
  } finally {
    await page.context().close();
  }
}
/** A tall picture of the whole scrolled list (for a smooth pan), after loading everything in it. */
async function tall(page, S, name, max = 30) {
  // Down to the end (or 8000 px), so every lazy picture has loaded.
  for (let i = 0, last = -1; i < max; i++) {
    await smoothScroll(page, 600, 250);
    await settle(page, 400);
    const y = await page.evaluate(() => window.scrollY);
    if (y === last || y > 8000) break;
    last = y;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page, 800);
  await cap.snap(page, S, name, { full: true, quality: 74 });
}

/** A tall picture of the page from the top, for a smooth pan (the page is left at the top). */
async function tallFrom(page, S, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await tall(page, S, name);
}

try {
  // 1 · Sign up: the landing page, Start free, the form, the code, the name, the feed.
  await step('s-signup', () => cap.guest(), async (page, S) => {
    await page.goto(`${WEB}/`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 1200 });
    await cap.tap(page, S, 'start', visible(page.getByRole('link', { name: /Start free/ })), { scroll: false });
    await page.waitForURL(/\/register/);
    await visible(page.getByLabel('Email')).waitFor();
    await cap.snap(page, S, 'b', { wait: 800 });
    const email = visible(page.getByLabel('Email'));
    await cap.mark(page, S, 'email', email, { scroll: false });
    await typeIn(page, S, 'c', email, ['liya', `.${d.tag}`, '@example.com']);
    const pw = visible(page.getByLabel(/^Password/));
    await cap.mark(page, S, 'pw', pw, { scroll: false });
    await typeIn(page, S, 'd', pw, [liya.pw.slice(0, 6), liya.pw.slice(6)]);
    const [day, month, year] = await page.locator('select').all();
    await cap.mark(page, S, 'day', day, { scroll: false });
    await day.selectOption({ index: 12 });
    await month.selectOption({ index: 5 });
    await cap.mark(page, S, 'year', year, { scroll: false });
    await year.selectOption('1998');
    await cap.snap(page, S, 'e');
    const terms = visible(page.getByRole('checkbox'));
    await cap.tap(page, S, 'terms', terms, { scroll: false });
    await cap.snap(page, S, 'f');
    await cap.tap(page, S, 'create', btn(page, 'Create account'), { scroll: false });
    const code = visible(page.getByLabel(/Verification code/i));
    await code.waitFor({ timeout: 30000 });
    await cap.snap(page, S, 'g', { wait: 600 });
    const otp = await otpFor(liya.email);
    await cap.mark(page, S, 'code', code, { scroll: false });
    await code.pressSequentially(otp.slice(0, 3), { delay: 60 });
    await cap.snap(page, S, 'h1', { wait: 100 });
    await code.pressSequentially(otp.slice(3), { delay: 60 });
    await page.waitForURL(/\/onboarding/, { timeout: 30000 });
    const nm = visible(page.getByLabel('Your name'));
    await nm.waitFor();
    await cap.snap(page, S, 'i', { wait: 800 });
    await cap.mark(page, S, 'name', nm, { scroll: false });
    await typeIn(page, S, 'j', nm, ['Liya', ' Tesfaye']);
    await cap.tap(page, S, 'continue', btn(page, 'Continue'), { scroll: false });
    await page.waitForURL(/\/feed/, { timeout: 30000 });
    await cap.snap(page, S, 'k', { wait: 2500 });
  });

  // 2 · The For You feed: at least 8 people, scrolled smoothly; a reaction and a comment.
  await step('s-foryou', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 2500);
    await cap.snap(page, S, 'a');
    await tall(page, S, 'tall');
    await cap.snap(page, S, 'bars', { wait: 200 });
  });

  // 3 · The Business feed: at least 8 businesses; open one, follow it.
  await step('s-bizfeed', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const t = visible(page.getByRole('tab', { name: /Business/ }));
    await cap.tap(page, S, 'tab', t, { scroll: false });
    await settle(page, 2500);
    await cap.snap(page, S, 'a');
    await tall(page, S, 'tall');
  });

  // 2b · She likes a post: a reaction and a comment.
  await step('s-react', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    const card = visible(page.getByText('Our wedding day!')).locator("xpath=ancestor::div[.//button[starts-with(@aria-label,'React to')]][1]");
    await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 64));
    await cap.snap(page, S, 'a', { wait: 600 });
    const react = visible(card.locator("button[aria-label^='React to']"));
    await cap.tap(page, S, 'react', react, { scroll: false });
    await page.waitForTimeout(500);
    await cap.snap(page, S, 'b', { wait: 300 });
    const love = visible(page.getByRole('group', { name: /React/i }).getByRole('button').nth(0));
    await cap.tap(page, S, 'love', love, { scroll: false });
    await cap.snap(page, S, 'c', { wait: 700 });
    const view = visible(card.getByRole('button', { name: /^View comments/ }));
    await cap.tap(page, S, 'comments', view, { scroll: false });
    const box = visible(page.getByPlaceholder('Write a comment...'));
    await box.waitFor({ timeout: 15000 });
    await box.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'd', { wait: 600 });
    await cap.mark(page, S, 'box', box, { scroll: false });
    await typeIn(page, S, 'e', box, ['Congratulations', ' Selam! 🎉']);
    await cap.tap(page, S, 'send', visible(page.getByRole('button', { name: 'Post comment' })), { scroll: false });
    await cap.snap(page, S, 'f', { wait: 1200 });
  });

  // 3b · She opens a business from the Business feed and follows it.
  await step('s-follow', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('tab', { name: /Business/ })).dispatchEvent('click');
    await settle(page, 2500);
    const name = visible(page.getByText('Sara Bakery', { exact: true }));
    await name.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 800 });
    const card = name.locator("xpath=ancestor::*[.//a[contains(., 'Visit')] or .//button[contains(., 'Visit')]][1]");
    const visit = visible(card.getByRole('link', { name: /Visit/ }).or(card.getByRole('button', { name: /Visit/ })));
    await cap.tap(page, S, 'visit', visit, { scroll: false });
    await page.waitForURL(/\/showroom\//, { timeout: 30000 });
    await cap.snap(page, S, 'b', { wait: 2000 });
    await tallFrom(page, S, 'site');
    // Back in the feed: the owner's name opens the business's profile, with Follow.
    await page.goBack({ waitUntil: 'networkidle' });
    await settle(page, 1500);
    const owner = visible(page.getByRole('link', { name: /Sara Tadesse/ }));
    await owner.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'c', { wait: 600 });
    await cap.tap(page, S, 'owner', owner, { scroll: false });
    await page.waitForURL(/\/profile\//, { timeout: 30000 });
    await cap.snap(page, S, 'c2', { wait: 1800 });
    const follow = visible(page.getByRole('button', { name: /^Follow/ }));
    await cap.tap(page, S, 'follow', follow);
    await cap.snap(page, S, 'd', { wait: 900 });
  });

  // 4 · Her personal profile: cover, photo, name, bio, city and a YouTube link.
  await step('s-profile', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/profile`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 1500 });
    await page.goto(`${WEB}/profile/edit`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'b', { wait: 1500 });
    const files = page.locator('input[type=file]');
    const coverBtn = visible(page.getByRole('button', { name: /Edit cover/ }).or(page.getByText('Edit cover')));
    await cap.mark(page, S, 'cover', coverBtn, { scroll: false });
    await files.nth(0).setInputFiles(IMG_FILE('sunset'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'c', { wait: 1500 });
    await files.nth(1).setInputFiles(IMG_FILE('flowers'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'd', { wait: 1500 });
    const bio = visible(page.getByPlaceholder(/Tell people who you are/));
    await bio.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.mark(page, S, 'bio', bio, { scroll: false });
    await typeIn(page, S, 'e', bio, ['I make wooden toys', ' for children in Addis 🧸']);
    const city = visible(page.getByPlaceholder('City, Country'));
    await city.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.mark(page, S, 'city', city, { scroll: false });
    await city.fill('Addis Ababa, Ethiopia');
    await cap.snap(page, S, 'f', { wait: 300 });
    const yt = visible(page.getByPlaceholder('YouTube channel URL'));
    await yt.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.mark(page, S, 'yt', yt, { scroll: false });
    await cap.snap(page, S, 'g', { wait: 300 });
    await yt.fill(d.VIDEO);
    await cap.snap(page, S, 'h', { wait: 300 });
    const save = btn(page, 'Save Profile');
    await cap.tap(page, S, 'save', save);
    await page.waitForTimeout(1500);
    await page.goto(`${WEB}/profile`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'i', { wait: 1500 });
  });

  // 5 · Her business: the New Business form, then Create.
  await step('s-biz', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/business/create`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 1500 });
    const files = page.locator('input[type=file]');
    await cap.mark(page, S, 'logo', visible(page.getByText('Upload logo')), { scroll: false });
    await files.nth(0).setInputFiles(IMG_FILE('toys'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await files.nth(1).setInputFiles(IMG_FILE('art'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'b', { wait: 1500 });
    const name = visible(page.getByPlaceholder("e.g. Abebe's Coffee Shop"));
    await name.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.mark(page, S, 'name', name, { scroll: false });
    await typeIn(page, S, 'c', name, ['Liya', ' Toy Shop']);
    const desc = visible(page.getByPlaceholder('What does your business do?'));
    await desc.fill('Wooden toys made by hand in Addis Ababa.');
    await cap.snap(page, S, 'd', { wait: 300 });
    const type = visible(page.getByPlaceholder(/Search: e\.g\./));
    await type.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 240));
    await cap.mark(page, S, 'type', type, { scroll: false });
    await type.pressSequentially('toy', { delay: 40 });
    await cap.snap(page, S, 'e', { wait: 900 });
    const opt = visible(page.getByRole('option').or(page.getByRole('button', { name: /Toy/ })).first());
    await cap.tap(page, S, 'pick', opt, { scroll: false });
    await cap.snap(page, S, 'f', { wait: 700 });
    const phone = visible(page.getByLabel('Contact Phone'));
    await phone.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.mark(page, S, 'phone', phone, { scroll: false });
    await phone.fill('0911 223 344');
    const addr = visible(page.getByPlaceholder('Your city or area'));
    await addr.fill('Bole, Addis Ababa');
    await cap.snap(page, S, 'g', { wait: 300 });
    const mine = visible(page.getByRole('button', { name: /my location/i }));
    await mine.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 420));
    await cap.tap(page, S, 'pin', mine, { scroll: false });
    await cap.snap(page, S, 'h', { wait: 2500 });
    const color = visible(page.getByRole('button', { name: /^Theme color/ }).nth(3));
    await color.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 360));
    await cap.tap(page, S, 'color', color, { scroll: false });
    await cap.snap(page, S, 'i', { wait: 400 });
    const create = btn(page, 'Create Business');
    await create.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 420));
    await cap.tap(page, S, 'create', create, { scroll: false });
    await page.waitForURL((u) => !u.pathname.includes('/business/create'), { timeout: 30000 });
    await cap.snap(page, S, 'j', { wait: 2000 });
  });
} finally {
  await cap.close();
  await d.pool.query('DELETE FROM users WHERE email = $1', [liya.email]).catch(() => {});
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
