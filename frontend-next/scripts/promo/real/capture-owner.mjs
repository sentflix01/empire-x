/**
 * Real screens for video 2, "For business owners" (scenes/owner.html), LOCAL
 * stack only. Abebe (seed.mjs: Abebe Store, with products) learns what a
 * template is, builds his store's website from scratch part by part, changes
 * the published site (edit, add, move, delete, Update), adds a second
 * business (Abebe Café) with a menu website, switches between the two, and
 * sells (an order, the price, the payment that came straight to him).
 * Each step saves stills to shots/o-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-owner.mjs
 *   node scripts/promo/real/capture-owner.mjs o-tpl,o-build   # only these
 * Later steps use what earlier ones made (o-edit needs o-build's site), so
 * run the steps they need with them. PROMO_DEBUG=<folder> keeps a screenshot
 * of a step that fails.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages, IMG_FILE } from './images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const DEBUG = process.env.PROMO_DEBUG;

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();
const btn = (page, name, exact = true) => visible(page.getByRole('button', { name, exact }));
const tab = (page, name) => visible(page.getByRole('tab', { name }));
/** Scrolls the nearest scrolling box (page or panel) so `loc` starts `off` px from the top of the screen. */
const into = (loc, off = 160) => loc.evaluate((el, off) => {
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  const dy = el.getBoundingClientRect().top - off;
  if (box) box.scrollBy(0, dy); else window.scrollBy(0, dy);
}, off).then(() => new Promise((r) => setTimeout(r, 350)));
const toTop = (page) => page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
const scrollTo = async (page, loc, offset = 70) => {
  await loc.evaluate((el, off) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top - off); }, offset);
  await page.waitForTimeout(300);
};
/** Closes the small notes ("Draft saved") that can sit over a button. */
const closeToasts = async (page) => {
  const x = page.getByRole('button', { name: /close toast/i });
  for (let k = await x.count(); k > 0; k -= 1) await x.first().click().catch(() => {});
};
/** Computer + tablet + phone screenshots of one site on a 720×1280 still (devices.webp). */
async function deviceStill(dir, phoneFile) {
  const { execFileSync } = await import('node:child_process');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xeef2f7:s=720x1280',
    '-i', path.join(dir, 'pc.png'), '-i', path.join(dir, 'tab.png'), '-i', path.join(dir, phoneFile), '-filter_complex',
    '[1]scale=660:-1,pad=iw+16:ih+16:8:8:0x1f2937[pc];[2]scale=330:-1,pad=iw+16:ih+16:8:8:0x1f2937[tb];[3]scale=232:-1,pad=iw+12:ih+24:6:12:0x1f2937[ph];'
    + '[0][pc]overlay=22:120[a];[a][tb]overlay=40:600[b];[b][ph]overlay=420:690',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', path.join(dir, 'devices.webp')]);
  fs.rmSync(path.join(dir, 'pc.png')); fs.rmSync(path.join(dir, 'tab.png'));
}
async function step(name, user, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await cap.page(user);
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
/** Types like a person, saving a still after each part. */
async function typeIn(page, S, base, loc, parts) {
  let text = '';
  for (const [i, part] of parts.entries()) {
    text += part;
    await loc.fill(text);
    await cap.snap(page, S, `${base}${i + 1}`, { wait: 120 });
  }
}
/** In the Studio: Sections → find → Add <label>; stills `${n}0` (found) and `${n}` (added). */
async function addPart(page, S, n, label) {
  const find = visible(page.getByPlaceholder(/Find a section/));
  await find.fill('');
  await into(find, 380);
  await cap.mark(page, S, `find${n}`, find, { scroll: false });
  await find.pressSequentially(label.split(' ')[0] === 'How' ? 'pay' : label.toLowerCase().split(' ')[0], { delay: 40 });
  await page.waitForTimeout(500);
  const add = visible(page.getByRole('button', { name: `Add ${label}`, exact: true }));
  await add.scrollIntoViewIfNeeded();
  await cap.snap(page, S, `${n}0`, { wait: 300 });
  await cap.tap(page, S, `add${n}`, add, { scroll: false });
  await page.waitForTimeout(800);
  await cap.snap(page, S, n, { wait: 400 });
}
/** The "Before you publish" window: tick each topic, then confirm (stills `${base}1`, `${base}2`). */
async function checklist(page, S, base) {
  const list = page.getByRole('list', { name: 'Topics to confirm' });
  if (!(await list.waitFor({ timeout: 12000 }).then(() => true, () => false))) return false;
  await cap.snap(page, S, `${base}1`, { wait: 700 });
  const boxes = list.getByRole('checkbox');
  for (let k = 0, n = await boxes.count(); k < n; k += 1) {
    const box = boxes.nth(k);
    await box.scrollIntoViewIfNeeded();
    await cap.tap(page, S, `${base}t${k + 1}`, box, { scroll: false });
    await page.waitForTimeout(250);
  }
  const ok = page.getByTestId('publish-checklist-confirm');
  await ok.scrollIntoViewIfNeeded();
  await cap.snap(page, S, `${base}2`, { wait: 500 });
  await cap.tap(page, S, `${base}ok`, ok, { scroll: false });
  return true;
}
const liveOf = async (owner, title) => (await d.pool.query(
  "SELECT id, slug FROM showrooms WHERE owner_id = $1 AND status = 'published' AND ($2::text IS NULL OR title = $2) ORDER BY created_at DESC LIMIT 1", [owner.id, title ?? null])).rows[0];
const CATEGORY = (c) => `${WEB}/showroom/create?step=2&category=${encodeURIComponent(c).replace(/%20/g, '+')}`;

try {
  // ── 1 · What a template is: a ready stack of parts ──
  await step('o-tpl', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'a', { wait: 500 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'b');
    const cat = visible(page.getByRole('button', { name: /^Business & Commerce/ }));
    await cap.tap(page, S, 'cat', cat, { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'c');
    // Many ready-made templates: scroll the list.
    for (const n of ['c2', 'c3']) {
      await smoothScroll(page, 420, 700);
      await settle(page, 800);
      await cap.snap(page, S, n);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(page, 600);
    const tpl = visible(page.getByText('Fashion & Clothing Store'));
    await tpl.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 420));
    await cap.snap(page, S, 'd0', { wait: 500 });
    await cap.tap(page, S, 'tpl', tpl, { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'd');
    const go = visible(page.getByRole('button', { name: 'Customize Starter' }));
    await cap.tap(page, S, 'go', go);
    await settle(page, 2500);
    await cap.snap(page, S, 'e');
    // The template is a stack of parts: the Sections list.
    await cap.tap(page, S, 'sections', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(900);
    await toTop(page);
    await cap.snap(page, S, 'f', { wait: 500 });
    const list = visible(page.getByText(/^Your page/));
    await list.evaluate((el) => {
      let box = el.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box) box.scrollBy(0, 260);
    });
    await cap.snap(page, S, 'g', { wait: 600 });
    await cap.tap(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await settle(page, 1500);
    await toTop(page);
    await cap.snap(page, S, 'h', { wait: 500 });
  });

  // ── 2 · Build Abebe Store's website from scratch ──
  await step('o-build', d.abebe, async (page, S) => {
    await page.goto(CATEGORY('Business & Commerce'), { waitUntil: 'networkidle' });
    await settle(page, 1800);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), { scroll: false });
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'b');
    await cap.tap(page, S, 'sections', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(800);
    await toTop(page);
    await cap.snap(page, S, 'c', { wait: 400 });
    // A blank page already has six parts (Things you sell is one). Add the rest, one by one.
    await addPart(page, S, 'p1', 'Opening hours');
    await addPart(page, S, 'p2', 'How to pay me');
    await addPart(page, S, 'p3', 'Map');
    await addPart(page, S, 'p4', 'Video');
    await page.getByPlaceholder(/Find a section/).fill('');
    // Fill them: like a form.
    await cap.tap(page, S, 'edit', tab(page, 'Edit'), { scroll: false });
    await page.waitForTimeout(900);
    await toTop(page);
    const name = visible(page.getByLabel('Business name'));
    await into(name, 380);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await cap.snap(page, S, 'e0');
    await typeIn(page, S, 'e', name, ['Abebe', ' Store']);
    const line = visible(page.getByLabel('One line about you'));
    await cap.mark(page, S, 'line', line, { scroll: false });
    await typeIn(page, S, 'f', line, ['Fresh teff,', ' honey and spices']);
    // Things you sell: three items with prices.
    const addItem = visible(page.getByRole('button', { name: /^Add item$/ }));
    for (const [k, [what, price]] of [['Teff flour (5 kg)', '450 ETB'], ['Honey (1 kg)', '300 ETB'], ['Berbere spice', '120 ETB']].entries()) {
      await into(addItem, 470);
      await cap.mark(page, S, `item${k + 1}`, addItem, { scroll: false });
      await cap.snap(page, S, `g${k + 1}0`, { wait: 300 });
      await addItem.click();
      await page.waitForTimeout(600);
      const nm = page.locator('[id^="items-"][id$="-name"]').last();
      await into(nm, 300);
      await nm.fill(what);
      await page.locator('[id^="items-"][id$="-price"]').last().fill(price);
      await cap.snap(page, S, `g${k + 1}`, { wait: 600 });
    }
    // Opening hours: the usual week, open on Sunday too.
    const use = visible(page.getByRole('button', { name: 'Use these hours' }));
    await into(use, 330);
    await cap.snap(page, S, 'h0');
    await cap.tap(page, S, 'hours', use, { scroll: false });
    await page.waitForTimeout(600);
    const sun = visible(page.getByRole('switch', { name: 'Open on Sunday' }));
    await into(sun, 420);
    await cap.snap(page, S, 'h1', { wait: 300 });
    await cap.tap(page, S, 'sunday', sun, { scroll: false });
    await cap.snap(page, S, 'h', { wait: 600 });
    // The video: paste a link.
    const vid = visible(page.getByPlaceholder('https://youtu.be/…'));
    await into(vid, 360);
    await cap.mark(page, S, 'video', vid, { scroll: false });
    await cap.snap(page, S, 'i0');
    await vid.fill(d.VIDEO);
    await cap.snap(page, S, 'i', { wait: 800 });
    // Colour, then the whole page on phone, tablet and computer.
    await cap.tap(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'j', { wait: 600 });
    const style = btn(page, 'Style: colours and lettering');
    await cap.tap(page, S, 'style', style, { scroll: false });
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'k');
    const green = visible(page.getByRole('button', { name: 'Colour 4', exact: true }));
    await cap.tap(page, S, 'green', green, { scroll: false });
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'l');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'm');
    await closeToasts(page);
    const pub = btn(page, 'Publish');
    await cap.tap(page, S, 'publish', pub, { scroll: false });
    await checklist(page, S, 'n');
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'o', { wait: 300 });
    // What a visitor sees: the whole page (tall), and on a computer and a tablet.
    const live = await liveOf(d.abebe);
    const url = `${WEB}/showroom/${live.slug}`;
    const visit = await cap.page(d.hanna);
    await visit.goto(url, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    await cap.snap(visit, S, 'x');
    for (let i = 0; i < 8; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
    for (const [n, w, h] of [['pc', 1280, 800], ['tab', 820, 1180]]) {
      const p2 = await cap.page(d.hanna, { viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
      await p2.goto(url, { waitUntil: 'networkidle' });
      await settle(p2, 1500);
      await p2.screenshot({ path: path.join(SHOTS, S, `${n}.png`) });
      await p2.context().close();
    }
    await deviceStill(path.join(SHOTS, S), 'x.webp');
  });

  // ── 3 · Change the live website: no code ──
  await step('o-edit', d.abebe, async (page, S) => {
    const live = await liveOf(d.abebe);
    await page.goto(`${WEB}/showrooms/${live.id}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'edit', btn(page, 'Edit'), { scroll: false });
    await visible(page.getByRole('button', { name: 'Update' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await tab(page, 'Edit').click().catch(() => {});
    await page.waitForTimeout(800);
    await toTop(page);
    // Edit: a new price for honey.
    const honey = page.locator('[id^="items-"][id$="-price"]').nth(1);
    await into(honey, 380);
    await cap.snap(page, S, 'b');
    await cap.mark(page, S, 'price', honey, { scroll: false });
    await honey.fill('');
    await cap.snap(page, S, 'b1', { wait: 200 });
    await honey.pressSequentially('280 ETB', { delay: 40 });
    await cap.snap(page, S, 'b2', { wait: 600 });
    // Add: Today's offer.
    await cap.tap(page, S, 'sections', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(800);
    await toTop(page);
    await cap.snap(page, S, 'c', { wait: 400 });
    await addPart(page, S, 'd', "Today's offer");
    await page.getByPlaceholder(/Find a section/).fill('');
    await tab(page, 'Edit').click();
    await page.waitForTimeout(800);
    const offer = visible(page.getByLabel('The offer'));
    await into(offer, 360);
    await cap.mark(page, S, 'offer', offer, { scroll: false });
    await cap.snap(page, S, 'e0');
    await typeIn(page, S, 'e', offer, ['Honey', ' 20% off', ' this week']);
    // Move it up, near the top.
    await cap.tap(page, S, 'sections2', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(800);
    await toTop(page);
    const up = visible(page.getByRole('button', { name: "Move Today's offer up" }));
    await into(up, 420);
    await cap.snap(page, S, 'f0', { wait: 400 });
    for (let k = 1; k <= 3; k++) {
      const u = visible(page.getByRole('button', { name: "Move Today's offer up" }));
      await cap.tap(page, S, `up${k}`, u, { scroll: false });
      await page.waitForTimeout(500);
      await cap.snap(page, S, `f${k}`, { wait: 300 });
    }
    // Delete: the map is not needed.
    const del = visible(page.getByRole('button', { name: 'Remove Map' }));
    await into(del, 420);
    await cap.snap(page, S, 'g0', { wait: 400 });
    await cap.tap(page, S, 'del', del, { scroll: false });
    await cap.snap(page, S, 'g', { wait: 600 });
    // Preview, then Update: live at once.
    await cap.tap(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'h', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'update', btn(page, 'Update'), { scroll: false });
    await checklist(page, S, 'i');
    await page.waitForURL(/\/showrooms\/[^/]+$/, { timeout: 40000 });
    await cap.snap(page, S, 'j', { wait: 300 });
    const visit = await cap.page(d.hanna);
    await visit.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    for (let i = 0; i < 8; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
  });

  // ── 4 · A second business: Abebe Café, with a menu website ──
  await step('o-second', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const add = visible(page.locator('a[href="/business/create"]'));
    await add.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.snap(page, S, 'a', { wait: 500 });
    await cap.tap(page, S, 'add', add, { scroll: false });
    await page.waitForURL(/\/business\/create/, { timeout: 30000 });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const files = page.locator('input[type=file]');
    await cap.mark(page, S, 'logo', visible(page.getByText('Upload logo')), { scroll: false });
    await files.nth(0).setInputFiles(IMG_FILE('cafe'));
    await cap.mark(page, S, 'cover', visible(page.getByText('Upload cover')), { scroll: false });
    await files.nth(1).setInputFiles(IMG_FILE('macchiato'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'c', { wait: 1500 });
    const name = visible(page.getByPlaceholder("e.g. Abebe's Coffee Shop"));
    await cap.mark(page, S, 'name', name, { scroll: false });
    await name.fill('Abebe Café');
    await visible(page.getByPlaceholder('What does your business do?')).fill('Coffee, tea and snacks, next to Abebe Store.');
    await cap.snap(page, S, 'd', { wait: 400 });
    const type = visible(page.getByPlaceholder(/Search: e\.g\./));
    await type.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.mark(page, S, 'type', type, { scroll: false });
    await type.pressSequentially('cafe', { delay: 60 });
    await settle(page, 900);
    await cap.snap(page, S, 'e');
    const opt = visible(page.getByText('Lounge & Café'));
    await cap.tap(page, S, 'pick', opt, { scroll: false });
    await cap.snap(page, S, 'f', { wait: 700 });
    const phone = visible(page.getByLabel('Contact Phone'));
    await phone.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 280));
    await cap.mark(page, S, 'phone', phone, { scroll: false });
    await phone.fill('0911 223 355');
    await visible(page.getByPlaceholder('Your city or area')).fill('Bole, Addis Ababa');
    const mine = visible(page.getByRole('button', { name: /my location/i }));
    await mine.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 440));
    await cap.tap(page, S, 'pin', mine, { scroll: false });
    await cap.snap(page, S, 'g', { wait: 2500 });
    const create = btn(page, 'Create Business');
    await create.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 420));
    await cap.tap(page, S, 'create', create, { scroll: false });
    await page.waitForURL((u) => !u.pathname.includes('/business/create'), { timeout: 30000 });
    await cap.snap(page, S, 'h', { wait: 2000 });
  });

  await step('o-cafe', d.abebe, async (page, S) => {
    // Her profile shows both businesses; the café is chosen. Build its website.
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const chip = visible(page.getByRole('button', { name: /Abebe Café/ }).or(page.getByRole('link', { name: /Abebe Café/ })));
    await chip.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 400 });
    await cap.tap(page, S, 'chip', chip, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'c', { wait: 400 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'd');
    const cat = visible(page.getByRole('button', { name: /^Food & Beverage/ }));
    await cap.tap(page, S, 'cat', cat, { scroll: false });
    await settle(page, 1800);
    await cap.snap(page, S, 'e');
    await cap.tap(page, S, 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), { scroll: false });
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'f');
    await cap.tap(page, S, 'sections', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(800);
    await toTop(page);
    // A café's blank page already has a Menu part (and Today's offer); show the list.
    await cap.snap(page, S, 'g', { wait: 400 });
    // Like every website part above the free plan, the café needs a plan to publish; the
    // demo gives it Premium, as the seed does for the other demo shops.
    await d.pool.query(
      `INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end)
       SELECT id,'premium','active',NOW(),NOW()+INTERVAL '30 days' FROM businesses b
       WHERE owner_id = $1 AND business_name = 'Abebe Café' AND NOT EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id)`, [d.abebe.id]);
    await cap.tap(page, S, 'edit', tab(page, 'Edit'), { scroll: false });
    await page.waitForTimeout(900);
    await toTop(page);
    const name = visible(page.getByLabel('Business name'));
    await into(name, 380);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await name.fill('Abebe Café');
    await visible(page.getByLabel('One line about you')).fill('Coffee, tea and fresh sambusa');
    await cap.snap(page, S, 'h', { wait: 600 });
    const addDish = visible(page.getByRole('button', { name: /^Add dish$/ }));
    for (const [k, [group, what, price]] of [['Hot drinks', 'Macchiato', '60 ETB'], ['Hot drinks', 'Spiced tea', '40 ETB'], ['Snacks', 'Sambusa', '50 ETB']].entries()) {
      await into(addDish, 470);
      await cap.mark(page, S, `dish${k + 1}`, addDish, { scroll: false });
      await cap.snap(page, S, `i${k + 1}0`, { wait: 300 });
      await addDish.click();
      await page.waitForTimeout(600);
      const nm = page.locator('[id^="dishes-"][id$="-name"]').last();
      await into(nm, 300);
      await page.locator('[id^="dishes-"][id$="-category"]').last().fill(group);
      await nm.fill(what);
      await page.locator('[id^="dishes-"][id$="-price"]').last().fill(price);
      await cap.snap(page, S, `i${k + 1}`, { wait: 600 });
    }
    await cap.tap(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'j', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'publish', btn(page, 'Publish'), { scroll: false });
    // Two businesses: the Studio may ask which one this website is for.
    const which = page.getByRole('dialog').filter({ hasText: /Which business|Choose which Business/i });
    if (await which.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await cap.snap(page, S, 'k0', { wait: 400 });
      await cap.tap(page, S, 'which', visible(which.getByText('Abebe Café')), { scroll: false });
      await page.waitForTimeout(500);
      const go = visible(which.getByRole('button', { name: /Publish|Continue|Use/ }));
      await cap.tap(page, S, 'whichOk', go, { scroll: false });
    }
    await checklist(page, S, 'k');
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'l', { wait: 300 });
    const live = await liveOf(d.abebe, 'Abebe Café');
    const visit = await cap.page(d.hanna);
    await visit.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    for (let i = 0; i < 6; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
  });

  // ── 5 · Switch between the two; both in the Business feed ──
  await step('o-switch', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const store = visible(page.getByRole('button', { name: /Abebe Store/ }).or(page.getByRole('link', { name: /Abebe Store/ })));
    await store.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 400 });
    await cap.tap(page, S, 'store', store, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const cafe = visible(page.getByRole('button', { name: /Abebe Café/ }).or(page.getByRole('link', { name: /Abebe Café/ })));
    await cap.tap(page, S, 'cafe', cafe, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    // Hanna's Business feed, newest first: both are there.
    const feed = await cap.page(d.hanna);
    await feed.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await visible(feed.getByRole('tab', { name: /Business/ })).dispatchEvent('click');
    await settle(feed, 1500);
    const sorts = feed.getByRole('group', { name: 'Sort businesses' });
    await sorts.getByRole('button', { name: 'Near you', pressed: true }).waitFor({ timeout: 20000 }).catch(() => {});
    await settle(feed, 2000);
    await sorts.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 160));
    await cap.snap(feed, S, 'd', { wait: 1000 });
    await cap.tap(feed, S, 'newest', visible(sorts.getByRole('button', { name: 'Newest' })), { scroll: false });
    await settle(feed, 2500);
    await cap.snap(feed, S, 'e', { wait: 800 });
    await smoothScroll(feed, 420, 700);
    await cap.snap(feed, S, 'f', { wait: 1500 });
    await smoothScroll(feed, 420, 700);
    await cap.snap(feed, S, 'g', { wait: 1500 });
    await feed.context().close();
  });

  // ── 6 · Selling: an order comes in; the price; the payment came straight to him ──
  await step('o-buy', d.kebede, async (page, S) => {
    const live = await liveOf(d.abebe, 'Abebe Store');
    await page.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const buy = visible(page.getByRole('button', { name: 'Buy Now' }));
    await scrollTo(page, buy, 330);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'buy', buy, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const go = visible(page.getByRole('button', { name: 'Continue' }));
    await cap.tap(page, S, 'continue', go, { scroll: false });
    await settle(page, 1500);
    await page.locator('#buyer-phone').fill('+251 912 345 678');
    await page.locator('#buyer-email').fill('kebede@example.com');
    await page.locator('#buyer-address').fill('Bole, near the bank');
    await page.locator('#buyer-notes').fill('Please deliver tomorrow morning. Thank you!');
    const send = visible(page.getByRole('button', { name: 'Send request' }));
    await send.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'c', { wait: 600 });
    await cap.tap(page, S, 'send', send, { scroll: false });
    await visible(page.getByText('Request sent')).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'd', { wait: 900 });
  });
  await step('o-sell', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const bell = visible(page.getByRole('link', { name: /Notifications/ }).or(page.getByRole('button', { name: /Notifications/ })));
    await cap.snap(page, S, 'a', { wait: 600 });
    await cap.tap(page, S, 'bell', bell, { scroll: false });
    await settle(page, 1800);
    await cap.snap(page, S, 'b');
    await page.goto(`${WEB}/orders`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'c0');
    await cap.tap(page, S, 'sales', visible(page.getByText('My Sales', { exact: true })), { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    const ok = visible(page.getByRole('button', { name: 'Confirm at this price' }));
    await scrollTo(page, ok, 420);
    const price = visible(page.getByPlaceholder(/Price per item/));
    await cap.mark(page, S, 'priceBox', price, { scroll: false });
    await cap.snap(page, S, 'd0', { wait: 300 });
    await price.pressSequentially('450', { delay: 40 });
    await cap.snap(page, S, 'd', { wait: 500 });
    await cap.tap(page, S, 'price', ok, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'e');
    // Kebede pays Abebe by telebirr and taps "I've paid" on his order page.
    await d.pool.query(`UPDATE orders SET status = 'payment_reported' WHERE buyer_id = $1`, [d.kebede.id]);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 1500);
    const paid = visible(page.getByRole('button', { name: 'Confirm payment received' }));
    await scrollTo(page, paid, 420);
    await cap.snap(page, S, 'f');
    await cap.tap(page, S, 'paid', paid, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'g', { wait: 300 });
  });
} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
