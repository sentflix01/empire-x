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
    const m = [...fs.readFileSync(LOG, 'utf8').matchAll(new RegExp(`DEV OTP for ${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: (\\d{6})`, 'g'))].pop();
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
    failed.push(`${name}: ${e.message.split('\n').filter((l) => /waiting for|Timeout|Error|locator|refused/.test(l)).slice(0, 3).join(' | ')}`);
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

/**
 * v3 (22 Dec 2026): scrolls `loc` to the middle of the screen, saves the still the
 * video shows at that moment, then records where `loc` is on it. The tap that
 * follows lands on that still, so the hand and the screen always match
 * (in v2 some taps were measured after a scroll the video had not shown yet).
 */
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
    // In For You, a business owner's post: "…" → Follow (the app's real way to follow).
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('tab', { name: /Social/ })).dispatchEvent('click');
    await settle(page, 1500);
    const post = visible(page.getByText('Dawit Fashion: new summer dresses')).locator("xpath=ancestor::div[.//button[starts-with(@aria-label,'React to')]][1]");
    await post.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 64));
    await cap.snap(page, S, 'c', { wait: 800 });
    const more = visible(post.getByRole('button', { name: 'More options for this post' }));
    await cap.tap(page, S, 'more', more, { scroll: false });
    const follow = visible(page.getByRole('menuitem', { name: /^Follow / }).or(page.getByRole('button', { name: /^Follow / })));
    await follow.waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'd', { wait: 500 });
    await cap.tap(page, S, 'follow', follow, { scroll: false });
    await cap.snap(page, S, 'e', { wait: 600 });
  });

  // 4 · Her personal profile: cover, photo, name, bio, city and a YouTube link.
  // v3 · Two sides of everyone: any post's "…" flips it to the person's business; ⤢ opens it big.
  await step('s-switch', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    // The card's words change when it flips, so the card itself gets a handle first.
    await visible(page.getByText('Dawit Fashion: new summer dresses')).evaluate((el) => el.closest('div.bg-card.rounded-2xl').setAttribute('data-promo-card', 'dawit'));
    const post = page.locator('[data-promo-card=dawit]');
    await smoothScroll(page, await post.evaluate((el) => el.getBoundingClientRect().top - 64), 900);
    await settle(page, 600);
    const dots = visible(post.getByRole('button', { name: 'Switch personal or business view' }));
    await spotTap(page, S, 'b', 'dots', dots, 'nearest');
    const biz = visible(page.getByRole('menuitemradio', { name: /Business Profile/ }));
    await spotTap(page, S, 'c', 'biz', biz, 'nearest');
    await page.waitForTimeout(600);
    await post.getByText(/Loading/i).waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await settle(page, 1500);
    const peek = visible(post.getByRole('button', { name: /^Quick profile peek/ }));
    await spotTap(page, S, 'd', 'peek', peek, 'nearest');
    await settle(page, 1500);
    const close = visible(page.getByRole('button', { name: /^Close/ }));
    await spotTap(page, S, 'e', 'close', close, 'nearest');
    await page.waitForTimeout(800);
    await spotTap(page, S, 'f', 'dots2', dots, 'nearest');
    const personal = visible(page.getByRole('menuitemradio', { name: /Personal Profile/ }));
    await spotTap(page, S, 'g', 'pers', personal, 'nearest');
    await settle(page, 1200);
    const photo = visible(post.getByRole('button', { name: /Open photo full screen/ }));
    await spotTap(page, S, 'h', 'photo', photo, 'nearest');
    await page.getByRole('dialog', { name: 'Photo viewer' }).waitFor({ timeout: 10000 });
    await settle(page, 1200);
    const shut = visible(page.getByRole('button', { name: 'Close photo' }));
    await spotTap(page, S, 'i', 'shut', shut, 'nearest');
    await settle(page, 800);
    await cap.snap(page, S, 'j');
  });

  await step('s-profile', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/profile`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 1500 });
    await cap.tap(page, S, 'edit', visible(page.locator('[data-page-guide="profile-edit-btn"]')), { scroll: false });
    await page.waitForURL(/\/profile\/edit/, { timeout: 30000 });
    await cap.snap(page, S, 'b', { wait: 1500 });
    const files = page.locator('input[type=file]');
    const coverBtn = visible(page.getByRole('button', { name: /Edit cover/ }).or(page.getByText('Edit cover')));
    await cap.mark(page, S, 'cover', coverBtn, { scroll: false });
    await files.nth(0).setInputFiles(IMG_FILE('sunset'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'c', { wait: 1500 });
    await cap.mark(page, S, 'avatar', visible(page.locator('[data-page-guide="profile-edit-avatar"]')), { scroll: false });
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
    const social = visible(page.getByText('Social Links', { exact: true }));
    await social.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 200));
    if (!(await page.getByPlaceholder('YouTube channel URL').isVisible())) {
      await cap.tap(page, S, 'social', social, { scroll: false });
      await page.waitForTimeout(500);
    }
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
    // From her profile: the Add Business tile.
    await page.goto(`${WEB}/profile`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a0', { wait: 1500 });
    await cap.tap(page, S, 'add', visible(page.locator('a[href="/business/create"]')), { scroll: false });
    await page.waitForURL(/\/business\/create/, { timeout: 30000 });
    await cap.snap(page, S, 'a', { wait: 1500 });
    const files = page.locator('input[type=file]');
    await cap.mark(page, S, 'logo', visible(page.getByText('Upload logo')), { scroll: false });
    await cap.mark(page, S, 'cover', visible(page.getByText('Upload cover')), { scroll: false });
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

  // 6 · Her website: from her profile into the Studio, a Video section with the film's link, Publish.
  // v3 · Her business, one action at a time, each tap on the screen the video shows.
  await step('s2-biz', () => cap.page(liya), async (page, S) => {
    await page.goto(`${WEB}/profile`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await spotTap(page, S, 'a', 'add', visible(page.locator('a[href="/business/create"]')), 'nearest');
    await page.waitForURL(/\/business\/create/, { timeout: 30000 });
    await settle(page, 1500);
    const files = page.locator('input[type=file]');
    await spot(page, S, 'b', 'logo', visible(page.getByText('Upload logo')), 'nearest');
    await files.nth(0).setInputFiles(IMG_FILE('toys'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1200);
    await spot(page, S, 'c', 'cover', visible(page.getByText('Upload cover')), 'nearest');
    await files.nth(1).setInputFiles(IMG_FILE('art'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1200);
    const name = visible(page.getByPlaceholder("e.g. Abebe's Coffee Shop"));
    await spot(page, S, 'd', 'name', name);
    await typeIn(page, S, 'd', name, ['Liya', ' Toy Shop']);
    const desc = visible(page.getByPlaceholder('What does your business do?'));
    await spot(page, S, 'e', 'desc', desc);
    await typeIn(page, S, 'e', desc, ['Wooden toys made by hand', ' in Addis Ababa.']);
    const type = visible(page.getByPlaceholder(/Search: e\.g\./));
    await spot(page, S, 'f', 'type', type);
    await type.pressSequentially('toy', { delay: 40 });
    await page.waitForTimeout(900);
    const opt = visible(page.getByRole('option').or(page.getByRole('button', { name: /Toy/ })).first());
    await spotTap(page, S, 'g', 'pick', opt, 'nearest');
    await settle(page, 700);
    const phone = visible(page.getByLabel('Contact Phone'));
    await spot(page, S, 'h', 'phone', phone);
    await typeIn(page, S, 'h', phone, ['0911', ' 223 344']);
    const addr = visible(page.getByPlaceholder('Your city or area'));
    await spot(page, S, 'i', 'addr', addr);
    await typeIn(page, S, 'i', addr, ['Bole, Addis Ababa']);
    await spotTap(page, S, 'j', 'pin', visible(page.getByRole('button', { name: /my location/i })));
    await settle(page, 2500);
    await spotTap(page, S, 'k', 'color', visible(page.getByRole('button', { name: /^Theme color/ }).nth(3)));
    await page.waitForTimeout(500);
    await spotTap(page, S, 'l', 'create', btn(page, 'Create Business'));
    await page.waitForURL((u) => !u.pathname.includes('/business/create'), { timeout: 30000 });
    await cap.snap(page, S, 'm', { wait: 2000 });
  });

  await step('s-site', () => cap.page(liya), async (page, S) => {
    // The Video section needs the Premium plan to publish (backend/routes/showrooms.ts).
    // The demo gives her shop a Premium plan, as the seed does for the other demo shops,
    // so the video does not stop on the payment page.
    await d.pool.query(
      `INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end)
       SELECT b.id,'premium','active',NOW(),NOW()+INTERVAL '30 days' FROM businesses b JOIN users u ON u.id = b.owner_id
       WHERE u.email = $1 AND NOT EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id)`, [liya.email]);
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'a', { wait: 500 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'b');
    if (DEBUG) await page.screenshot({ path: path.join(DEBUG, 's-site-b.png') });
    // Category (already picked from her business), a ready-made template, Customize.
    const cat = visible(page.getByRole('button', { name: /^Business & Commerce/ }));
    await cap.tap(page, S, 'cat', cat, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    const scratch = visible(page.getByRole('button', { name: /^Start from scratch/ }));
    await cap.tap(page, S, 'scratch', scratch, { scroll: false });
    await settle(page, 2500);
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await cap.snap(page, S, 'd', { wait: 1000 });
    const sections = visible(page.getByRole('tab', { name: 'Sections' }));
    await cap.tap(page, S, 'sections', sections, { scroll: false });
    await page.waitForTimeout(700);
    const find = visible(page.getByPlaceholder(/Find a section/));
    await cap.mark(page, S, 'find', find);
    await find.pressSequentially('video', { delay: 50 });
    await cap.snap(page, S, 'e', { wait: 600 });
    const add = visible(page.getByRole('button', { name: /^Add Video/ }));
    await cap.tap(page, S, 'add', add);
    await cap.snap(page, S, 'f', { wait: 900 });
    await cap.tap(page, S, 'edittab', visible(page.getByRole('tab', { name: 'Edit' })), { scroll: false });
    await page.waitForTimeout(800);
    const link = visible(page.getByPlaceholder('https://youtu.be/…'));
    const into = (loc, off) => loc.evaluate((el, off) => {
      let box = el.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      const dy = el.getBoundingClientRect().top - off;
      if (box) box.scrollBy(0, dy); else window.scrollBy(0, dy);
    }, off);
    await into(link, 360);
    await page.waitForTimeout(400);
    await cap.mark(page, S, 'link', link, { scroll: false });
    await cap.snap(page, S, 'g');
    await link.fill(d.VIDEO);
    await cap.snap(page, S, 'h', { wait: 1500 });
    const name = visible(page.getByLabel('Business name'));
    await into(name, 360);
    await page.waitForTimeout(400);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await name.fill('Liya Toy Shop');
    await visible(page.getByLabel('One line about you')).fill('Wooden toys made by hand');
    await cap.snap(page, S, 'h2', { wait: 800 });
    // Her film on her card in the Business feed: More → Feed Spotlight → Choose sections → Video → Save.
    await cap.tap(page, S, 'more', visible(page.getByRole('button', { name: 'More options' })), { scroll: false });
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'k1', { wait: 300 });
    await cap.tap(page, S, 'spot', visible(page.getByRole('button', { name: 'Feed Spotlight' })), { scroll: false });
    const spotBody = page.getByTestId('spotlight-settings-body');
    await spotBody.waitFor({ timeout: 30000 });
    await settle(page, 1200);
    await cap.snap(page, S, 'k2', { wait: 500 });
    const choose = spotBody.getByRole('radio', { name: /Choose sections/ });
    await choose.scrollIntoViewIfNeeded();
    await cap.tap(page, S, 'choose', choose, { scroll: false });
    await page.waitForTimeout(500);
    const vid = spotBody.getByRole('checkbox', { name: /^Video/ });
    await vid.scrollIntoViewIfNeeded();
    await cap.tap(page, S, 'vid', vid, { scroll: false });
    // The "Draft saved" note sits over Save; close it with its ×.
    const closeToast = page.getByRole('button', { name: /close toast/i });
    for (let k = await closeToast.count(); k > 0; k -= 1) await closeToast.first().click().catch(() => {});
    await settle(page, 1500);
    await cap.snap(page, S, 'k3', { wait: 800 });
    const save = visible(page.getByRole('button', { name: 'Save', exact: true }));
    await cap.tap(page, S, 'spotsave', save, { scroll: false });
    await spotBody.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1000);
    const pub = visible(page.getByRole('button', { name: 'Publish' }));
    await cap.tap(page, S, 'publish', pub, { scroll: false });
    // The real "Before you publish" window: she ticks each topic, then confirms.
    const checklist = page.getByRole('list', { name: 'Topics to confirm' });
    const hasChecklist = await checklist.waitFor({ timeout: 15000 }).then(() => true, () => false);
    if (hasChecklist) {
      await cap.snap(page, S, 'h3', { wait: 700 });
      const boxes = checklist.getByRole('checkbox');
      const n = await boxes.count();
      for (let k = 0; k < n; k += 1) {
        const box = boxes.nth(k);
        await box.scrollIntoViewIfNeeded();
        await cap.tap(page, S, `tick${k + 1}`, box, { scroll: false });
        await page.waitForTimeout(250);
      }
      const ok = page.getByTestId('publish-checklist-confirm');
      await ok.scrollIntoViewIfNeeded();
      await cap.snap(page, S, 'h4', { wait: 500 });
      await cap.tap(page, S, 'confirm', ok, { scroll: false });
    }
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'i', { wait: 400 });
  });

  // v3 · Her website on the Live preview: tap the words and type, add a Video part below,
  // its link, then Feed Spotlight and Publish. Each tap on the screen the video shows.
  await step('s2-site', () => cap.page(liya), async (page, S) => {
    await d.pool.query(
      `INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end)
       SELECT b.id,'premium','active',NOW(),NOW()+INTERVAL '30 days' FROM businesses b JOIN users u ON u.id = b.owner_id
       WHERE u.email = $1 AND NOT EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id)`, [liya.email]);
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await spotTap(page, S, 'a', 'build', build);
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await spotTap(page, S, 'b', 'cat', visible(page.getByRole('button', { name: /^Business & Commerce/ })), 'nearest');
    await settle(page, 1500);
    await spotTap(page, S, 'c', 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), 'nearest');
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await visible(page.getByRole('tab', { name: 'Preview' })).click().catch(() => {});
    await settle(page, 1200);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 'd', { wait: 500 });
    const editor = () => visible(page.getByTestId('inline-text-editor').or(page.getByTestId('inline-detail-editor')));
    /** Tap words on the page (still `${base}t` first), type `parts` over them, Enter. */
    async function typeOver(base, target, parts) {
      await spotTap(page, S, `${base}t`, base, target, 'center');
      await editor().waitFor({ timeout: 10000 });
      await page.keyboard.press('ControlOrMeta+A');
      for (const [i, part] of parts.entries()) {
        await page.keyboard.type(part, { delay: 25 });
        await cap.snap(page, S, `${base}${i + 1}`, { wait: 150 });
      }
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
    }
    const hero = page.locator('[data-preview-section=hero]').first();
    console.log('  sections:', await page.locator('[data-preview-section]').evaluateAll((e) => e.map((x) => x.getAttribute('data-preview-section'))).then((a) => a.join(',')));
    // A tap on the top part chooses it; then its words can be tapped and typed over.
    {
      const b = await hero.boundingBox();
      const at = [10, Math.round(b.y + Math.min(b.height - 12, 90))];
      (cap.taps[S] ||= {}).hero0 = at;
      await page.touchscreen.tap(...at);
      await page.waitForTimeout(700);
      if (await editor().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
      console.log('  hero words:', await hero.locator('[data-inline-field],[data-add-word]').evaluateAll((e) => e.map((x) => x.getAttribute('data-inline-field') || '+' + x.getAttribute('data-add-word'))).then((a) => a.join(',')));
    }
    await typeOver('name', visible(hero.locator('[data-inline-field=title]').or(hero.locator('[data-add-word=title]'))), ['Liya', ' Toy Shop']);
    await typeOver('line', visible(hero.locator('[data-inline-field=subtitle]').or(hero.locator('[data-add-word=subtitle]'))), ['Wooden toys', ' made by hand']);
    // Choose the top part (a tap on its own background), then "Add a section below".
    await hero.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await page.waitForTimeout(400);
    const hb = await hero.boundingBox();
    const at = [10, Math.round(hb.y + Math.min(hb.height - 12, 90))];
    await cap.snap(page, S, 'e', { wait: 300 });
    (cap.taps[S] ||= {}).hero = at;
    await page.touchscreen.tap(...at);
    await page.waitForTimeout(700);
    if (await editor().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    const heroLabel = (await hero.locator('[data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await spotTap(page, S, 'f', 'plus', visible(page.getByRole('button', { name: `Add a section below ${heroLabel}` })), 'nearest');
    const pick = page.getByRole('dialog').filter({ hasText: `Add below ${heroLabel}` });
    await pick.waitFor({ timeout: 10000 });
    await page.waitForTimeout(400);
    const search = pick.getByRole('searchbox').or(pick.getByRole('textbox')).first();
    await spot(page, S, 'g', 'find', search, 'nearest');
    await search.pressSequentially('video', { delay: 40 });
    await page.waitForTimeout(500);
    const opt = visible(pick.getByRole('button', { name: /^(Add )?Video/ }).or(pick.getByRole('menuitem', { name: /^Video/ })).or(pick.getByRole('option', { name: /^Video/ })));
    await spotTap(page, S, 'h', 'add', opt, 'nearest');
    await settle(page, 1200);
    const video = page.locator('[data-preview-section=video]').first();
    await video.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await page.waitForTimeout(400);
    const vLabel = (await video.locator('[data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await spotTap(page, S, 'i', 'vedit', visible(page.getByRole('button', { name: `Edit ${vLabel}`, exact: true })), 'nearest');
    const link = visible(page.getByPlaceholder('https://youtu.be/…'));
    await spot(page, S, 'j', 'link', link, 'center');
    await link.fill(d.VIDEO);
    await cap.snap(page, S, 'k', { wait: 1200 });
    const close = page.getByRole('button', { name: /Close the section form|Show form|Close/ }).filter({ visible: true }).first();
    if (await close.count()) await close.tap().catch(() => {}); else await page.keyboard.press('Escape');
    await visible(page.getByRole('tab', { name: 'Preview' })).click().catch(() => {});
    await page.waitForTimeout(900);
    await video.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await cap.snap(page, S, 'l', { wait: 1500 });
    // Her film on her card in the Business feed: More → Feed Spotlight → Choose sections → Video → Save.
    await spotTap(page, S, 'm', 'more', visible(page.getByRole('button', { name: 'More options' })), 'nearest');
    await page.waitForTimeout(600);
    await spotTap(page, S, 'n', 'spot', visible(page.getByRole('button', { name: 'Feed Spotlight' })), 'nearest');
    const spotBody = page.getByTestId('spotlight-settings-body');
    await spotBody.waitFor({ timeout: 30000 });
    await settle(page, 1200);
    await spotTap(page, S, 'o', 'choose', spotBody.getByRole('radio', { name: /Choose sections/ }), 'center');
    await page.waitForTimeout(500);
    await spotTap(page, S, 'p', 'vid', spotBody.getByRole('checkbox', { name: /^Video/ }), 'center');
    const closeToast = page.getByRole('button', { name: /close toast/i });
    for (let k = await closeToast.count(); k > 0; k -= 1) await closeToast.first().click().catch(() => {});
    await settle(page, 1500);
    await spotTap(page, S, 'q', 'spotsave', visible(page.getByRole('button', { name: 'Save', exact: true })), 'nearest');
    await spotBody.waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1000);
    await spotTap(page, S, 'r', 'publish', visible(page.getByRole('button', { name: 'Publish' })), 'nearest');
    const checklist = page.getByRole('list', { name: 'Topics to confirm' });
    if (await checklist.waitFor({ timeout: 15000 }).then(() => true, () => false)) {
      await settle(page, 700);
      const boxes = checklist.getByRole('checkbox');
      for (let k = 0, n = await boxes.count(); k < n; k += 1) {
        await spotTap(page, S, `s${k + 1}`, `tick${k + 1}`, boxes.nth(k), 'nearest');
        await page.waitForTimeout(250);
      }
      await spotTap(page, S, 't', 'confirm', page.getByTestId('publish-checklist-confirm'), 'nearest');
    } else {
      const why = await page.getByRole('alert').allInnerTexts().catch(() => []);
      throw new Error(`Publish refused: ${why.join(' | ').slice(0, 200)}`);
    }
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'u', { wait: 400 });
  });

  // 7 · The live site plays the film; her business is in the Business feed for everyone.
  await step('s-live', () => cap.page(d.kebede, { reducedMotion: 'no-preference' }), async (page, S) => {
    const { rows: [live] } = await d.pool.query("SELECT slug FROM showrooms s JOIN users u ON u.id = s.owner_id WHERE u.email = $1 ORDER BY s.created_at DESC LIMIT 1", [liya.email]);
    await page.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await cap.snap(page, S, 'a', { wait: 2500 });
    const frame = page.locator('iframe[src*="youtube"]').first();
    await frame.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 200));
    await cap.snap(page, S, 'b', { wait: 2500 });
    // YouTube does not play videos to this cloud computer ("Video unavailable"), so the
    // capture keeps the real tile, the tap on Play and the player's box; the scene lays the
    // first seconds of the film (Big Buck Bunny, CC BY, Blender Foundation) into that box.
    await cap.mark(page, S, 'play', frame, { scroll: false, box: true });
    // The Business feed, newest first: her card is there.
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('tab', { name: /Business/ })).dispatchEvent('click');
    await settle(page, 1500);
    // The feed turns to "Near you" by itself once the location is known; wait for that,
    // or it overrides the tap on Newest.
    const sorts = page.getByRole('group', { name: 'Sort businesses' });
    await sorts.getByRole('button', { name: 'Near you', pressed: true }).waitFor({ timeout: 20000 }).catch(() => {});
    await settle(page, 2500);
    await cap.snap(page, S, 'c0', { wait: 800 });
    // Scroll down to the two buttons, then tap Newest where it is on screen.
    await sorts.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 160));
    await cap.snap(page, S, 'c1', { wait: 1200 });
    const newest = visible(sorts.getByRole('button', { name: 'Newest' }));
    await cap.tap(page, S, 'newest', newest, { scroll: false });
    await settle(page, 2500);
    const mine = visible(page.getByRole('heading', { name: 'Liya Toy Shop' }).or(page.getByText('Liya Toy Shop', { exact: true })));
    await mine.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 330));
    await cap.snap(page, S, 'c', { wait: 2500 });
    // A little lower: her whole video tile, and where its Play button is.
    await mine.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 150));
    await cap.snap(page, S, 'd', { wait: 2000 });
    await cap.mark(page, S, 'feedplay', visible(page.getByRole('button', { name: /^Play video:/ })), { scroll: false, box: true });
  });
} finally {
  await cap.close();
  await d.pool.query('DELETE FROM users WHERE email = $1', [liya.email]).catch(() => {});
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
