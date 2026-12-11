/**
 * Real screens for the "how it works" guide video (scenes/guide.html) and
 * the builder video (scenes/builder.html), LOCAL stack only, with the demo
 * data from seed.mjs. Each step saves stills to shots/g-<step>/ (guide) or
 * shots/b-<step>/ (builder) and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-guide.mjs            # every step
 *   node scripts/promo/real/capture-guide.mjs g-life,g-scroll
 * A step that fails saves what was on screen to $PROMO_DEBUG (if set) and
 * the run goes on; the list of failures is printed at the end.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS } from './lib.mjs';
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

/** Scrolls the nearest scrolling box (page or panel) so `loc` starts `off` px from the top of the screen. */
const into = (loc, off = 160) => loc.evaluate((el, off) => {
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  const dy = el.getBoundingClientRect().top - off;
  if (box) box.scrollBy(0, dy); else window.scrollBy(0, dy);
}, off).then(() => new Promise((r) => setTimeout(r, 350)));
const tab = (page, name) => visible(page.getByRole('tab', { name }));
const STUDIO = `${WEB}/showroom/create?step=3&category=Business+%26+Commerce`;
/** Computer + tablet + phone screenshots of one site on a 720×1280 still (devices.webp). */
async function deviceStill(dir, phoneFile = 'x.webp') {
  const { execFileSync } = await import('node:child_process');
  const phone = path.join(dir, phoneFile);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xeef2f7:s=720x1280',
    '-i', path.join(dir, 'pc.png'), '-i', path.join(dir, 'tab.png'), '-i', phone, '-filter_complex',
    '[1]scale=660:-1,pad=iw+16:ih+16:8:8:0x1f2937[pc];[2]scale=330:-1,pad=iw+16:ih+16:8:8:0x1f2937[tb];[3]scale=232:-1,pad=iw+12:ih+24:6:12:0x1f2937[ph];'
    + '[0][pc]overlay=22:120[a];[a][tb]overlay=40:600[b];[b][ph]overlay=420:690',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', path.join(dir, 'devices.webp')]);
  fs.rmSync(path.join(dir, 'pc.png')); fs.rmSync(path.join(dir, 'tab.png'));
}
/** Runs one step on a fresh signed-in page; on failure keeps a screenshot and goes on. */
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
/** The whole post card that shows `text`. */
const postWith = (page, text) => visible(page.getByText(text)).locator("xpath=ancestor::div[.//button[starts-with(@aria-label,'React to')]][1]");
const feedTop = async (page) => {
  await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
  await visible(page.getByPlaceholder("What's happening?")).waitFor({ timeout: 30000 });
};
/** Scrolls so that `loc` starts `offset` units below the top bar. */
const scrollTo = async (page, loc, offset = 70) => {
  await loc.evaluate((el, off) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top - off); }, offset);
  await page.waitForTimeout(300);
};

try {
  // ── 1 · Share your life: post a photo; friends like, comment and chat ──
  await step('g-life', d.hanna, async (page, S) => {
    await feedTop(page);
    await cap.snap(page, S, 'a');
    const photo = page.locator('label:has(input[aria-label="Add a photo"])').filter({ visible: true }).first();
    await cap.mark(page, S, 'photo', photo);
    await visible(page.locator('input[aria-label="Add a photo"]')).setInputFiles(IMG_FILE('sunset'));
    await visible(page.locator('img[src^="blob:"], img[src*="/uploads/"]')).waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'b', { wait: 700 });
    const box = visible(page.getByPlaceholder("What's happening?"));
    await cap.mark(page, S, 'box', box);
    await box.pressSequentially('Sunset over Addis tonight 🌅', { delay: 5 });
    await cap.snap(page, S, 'c', { wait: 200 });
    await cap.tap(page, S, 'post', btn(page, 'Post'), { scroll: false });
    const mine = visible(page.getByText('Sunset over Addis tonight'));
    await mine.waitFor({ timeout: 20000 });
    await settle(page, 800);
    const article = postWith(page, 'Sunset over Addis tonight');
    await scrollTo(page, article);
    await cap.snap(page, S, 'd');
    // Friends react, comment and send a message.
    const { rows: [p] } = await d.pool.query("SELECT id FROM posts WHERE author_id = $1 ORDER BY created_at DESC LIMIT 1", [d.hanna.id]);
    await d.like(d.dawit, p.id, '❤️'); await d.like(d.meron, p.id, '😍');
    await d.comment(d.meron, p.id, 'Wow, beautiful! 😍');
    await page.reload({ waitUntil: 'networkidle' });
    const again = postWith(page, 'Sunset over Addis tonight');
    await again.waitFor({ timeout: 20000 });
    await scrollTo(page, again);
    await cap.snap(page, S, 'e', { wait: 800 });
    const comments = visible(again.getByRole('button', { name: /^View comments/ }));
    await cap.mark(page, S, 'comments', comments, { scroll: false });
    await comments.dispatchEvent('click');
    const c1 = visible(page.getByText('Wow, beautiful!'));
    await c1.waitFor({ timeout: 15000 });
    await page.evaluate(() => window.scrollBy(0, 260));
    await cap.snap(page, S, 'f', { wait: 600 });
    // Dawit sends a message; the chat opens.
    const conv = await d.dm(d.dawit, d.hanna, 'Love this photo! 😍');
    await page.goto(`${WEB}/messages/${conv}`, { waitUntil: 'networkidle' });
    await visible(page.getByText('Love this photo!')).waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'g', { wait: 800 });
  });
  // ── 2 · Explore the feeds ───────────────────────────────────────────────
  // Scroll the Personal feed; open a photo full screen and zoom in.
  await step('g-scroll', d.hanna, async (page, S) => {
    await feedTop(page);
    const first = postWith(page, 'Sunday at Entoto');
    await scrollTo(page, first, 64);
    await cap.snap(page, S, 'a');
    const second = postWith(page, 'Coffee with my sisters');
    await scrollTo(page, second, 64);
    await cap.snap(page, S, 'b');
    const open = visible(second.getByRole('button', { name: /Open photo full screen/ }));
    await cap.mark(page, S, 'photo', open, { scroll: false });
    await open.dispatchEvent('click');
    const viewer = visible(page.getByRole('dialog'));
    await viewer.waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'c', { wait: 700 });
  });

  // Peek at a friend without leaving the feed; switch to their business.
  await step('g-peek', d.hanna, async (page, S) => {
    await feedTop(page);
    const p3 = postWith(page, 'New dresses just arrived');
    await scrollTo(page, p3, 64);
    await cap.snap(page, S, 'a');
    const peek = visible(p3.getByRole('button', { name: /Quick profile peek/ }));
    await cap.mark(page, S, 'peek', peek, { scroll: false });
    await peek.dispatchEvent('click');
    const close = visible(page.getByRole('button', { name: 'Close (Esc)' }));
    await close.waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'b', { wait: 900 });
    const sw = visible(page.getByRole('button', { name: 'Business', exact: true }));
    await cap.mark(page, S, 'switch', sw, { scroll: false });
    await sw.dispatchEvent('click');
    await cap.snap(page, S, 'c', { wait: 1500 });
    await cap.mark(page, S, 'close', close, { scroll: false });
    await close.dispatchEvent('click');
    await cap.snap(page, S, 'd', { wait: 600 });
  });

  // The Business feed: shops and services near you, and friends' businesses.
  await step('g-biz', d.hanna, async (page, S) => {
    await feedTop(page);
    await cap.snap(page, S, 'a');
    const biz = visible(page.getByRole('tab', { name: 'Business' }));
    await cap.mark(page, S, 'biz', biz, { scroll: false });
    await biz.dispatchEvent('click');
    await page.waitForTimeout(1500);
    await cap.snap(page, S, 'b', { wait: 1200 });
    await page.evaluate(() => window.scrollBy(0, 420));
    await cap.snap(page, S, 'c', { wait: 900 });
  });

  // ── 3 · Find what you need: hotels near you, nearest first; compare and book ──
  await step('g-search', d.hanna, async (page, S) => {
    await feedTop(page);
    await cap.snap(page, S, 'a');
    const search = btn(page, 'Search');
    await cap.mark(page, S, 'search', search, { scroll: false });
    await page.goto(`${WEB}/search`, { waitUntil: 'networkidle' });
    const input = visible(page.getByPlaceholder(/Search people/));
    await cap.mark(page, S, 'input', input);
    await cap.snap(page, S, 'b');
    await input.pressSequentially('hotel', { delay: 30 });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    const tab = visible(page.getByRole('button', { name: /^Businesses/ }));
    await cap.tap(page, S, 'tab', tab);
    await settle(page, 1200);
    await cap.snap(page, S, 'd');
    const filters = btn(page, 'Filters');
    await cap.tap(page, S, 'filters', filters);
    await page.waitForTimeout(600);
    const near = visible(page.getByRole('button', { name: /distance|nearest/i }));
    await cap.tap(page, S, 'near', near);
    await settle(page, 1800);
    await cap.snap(page, S, 'e');
    await filters.tap();
    await settle(page, 1200);
    await cap.snap(page, S, 'f');
  });

  // ── 4 · Start: Build your mini website → kind of business → template ──
  await step('g-start', d.abebe, async (page, S) => {
    await feedTop(page);
    await tab(page, 'Business').dispatchEvent('click');
    await settle(page, 1500);
    const go = visible(page.getByRole('button', { name: 'Get Started' }).or(page.getByRole('link', { name: 'Get Started' })));
    await go.waitFor();
    await cap.mark(page, S, 'go', go, { scroll: false });
    await cap.snap(page, S, 'a', { wait: 900 });
    await page.goto(`${WEB}/showroom/create`, { waitUntil: 'networkidle' });
    await settle(page, 1200);
    const cat = visible(page.getByRole('button', { name: /^Business & Commerce/ }));
    await cap.mark(page, S, 'cat', cat, { scroll: false });
    await cap.snap(page, S, 'b');
    await cat.click();
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    await cap.mark(page, S, 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), { scroll: false });
    await cap.mark(page, S, 'tpl', visible(page.getByText('Fashion Clothing Store')), { scroll: false });
  });

  // Path A: a ready-made template, one tap.
  await step('g-pathA', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/showroom/create?step=2&category=Business+%26+Commerce&template=fashion-clothing-store`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const go = visible(page.getByRole('button', { name: 'Customize Starter' }));
    await cap.mark(page, S, 'go', go, { scroll: false });
    await go.click();
    await settle(page, 2000);
    await tab(page, 'Preview').click();
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    await page.mouse.move(180, 420);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(900);
    await cap.snap(page, S, 'c');
  });

  // Path B and the rest: start from scratch, add pieces, fill the form, colour, publish.
  await step('g-studio', d.abebe, async (page, S) => {
    await page.goto(STUDIO, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');                       // blank site, Edit form
    await tab(page, 'Sections').click();
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'b');                       // the pieces on the page
    const addHours = visible(page.getByRole('button', { name: 'Add Opening hours' }));
    await into(addHours, 330);
    await cap.snap(page, S, 'c');
    await cap.mark(page, S, 'addHours', addHours, { scroll: false });
    await addHours.click();
    await page.waitForTimeout(900);
    await cap.snap(page, S, 'd');                       // added
    await tab(page, 'Edit').click();
    await page.waitForTimeout(900);
    // fill1: a photo in Photos
    const addPhotoItem = visible(page.getByRole('button', { name: /^Add photo$/ }));
    await into(addPhotoItem, 360);
    await cap.snap(page, S, 'e');
    await cap.mark(page, S, 'addPhoto', addPhotoItem, { scroll: false });
    await addPhotoItem.click();
    await page.waitForTimeout(500);
    const file = page.locator('input[type=file]').first();
    await file.setInputFiles(IMG_FILE('store'));
    await page.getByText('Uploading…').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    await into(visible(page.getByRole('button', { name: /^Add photo$/ })), 520);
    await cap.snap(page, S, 'f');
    // fill2: name and one line
    const name = visible(page.getByLabel('Business name'));
    await into(name, 380);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await cap.snap(page, S, 'g');
    await name.pressSequentially('Abebe Store', { delay: 20 });
    await cap.snap(page, S, 'h', { wait: 700 });
    const line = visible(page.getByLabel('One line about you'));
    await line.pressSequentially('Fresh teff, honey and spices', { delay: 15 });
    await cap.snap(page, S, 'i', { wait: 700 });
    // fill3: paste a link
    const yt = visible(page.getByLabel('YouTube link'));
    await into(yt, 380);
    await cap.mark(page, S, 'link', yt, { scroll: false });
    await cap.snap(page, S, 'j');
    await yt.fill('https://youtube.com/@abebestore');
    await cap.snap(page, S, 'k', { wait: 500 });
    // fill4: the days you are open
    const use = visible(page.getByRole('button', { name: 'Use these hours' }));
    await into(use, 330);
    await cap.mark(page, S, 'useHours', use, { scroll: false });
    await cap.snap(page, S, 'l');
    await use.click();
    await page.waitForTimeout(600);
    const sun = visible(page.getByRole('switch', { name: 'Open on Sunday' }));
    await cap.mark(page, S, 'sunday', sun, { scroll: false });
    await sun.click();
    await cap.snap(page, S, 'm', { wait: 600 });
    // fill5: a product with a price
    const addItem = visible(page.getByRole('button', { name: /^Add item$/ }));
    await into(addItem, 420);
    await cap.mark(page, S, 'addItem', addItem, { scroll: false });
    await cap.snap(page, S, 'n');
    await addItem.click();
    await page.waitForTimeout(600);
    const item = page.locator('[id^="items-"][id$="-name"]').last();
    await into(item, 330);
    await item.fill('Teff flour (5 kg)');
    await page.locator('[id^="items-"][id$="-price"]').last().fill('450 ETB');
    await cap.snap(page, S, 'o', { wait: 700 });
    await addItem.click();
    await page.waitForTimeout(500);
    await page.locator('[id^="items-"][id$="-name"]').last().fill('Honey');
    await page.locator('[id^="items-"][id$="-price"]').last().fill('300 ETB');
    // style: colour, then device sizes
    const style = btn(page, 'Style: colours and lettering');
    await cap.mark(page, S, 'style', style, { scroll: false });
    await tab(page, 'Preview').click();
    await settle(page, 900);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 'p', { wait: 600 });
    await style.click();
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'q');
    const green = visible(page.getByRole('button', { name: 'Colour 4', exact: true }));
    await cap.mark(page, S, 'green', green, { scroll: false });
    await green.click();
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'r');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await cap.snap(page, S, 's');
    // publish
    const pub = btn(page, 'Publish');
    await cap.mark(page, S, 'publish', pub, { scroll: false });
    await pub.click();
    await page.waitForURL(/\/showrooms\//, { timeout: 30000 });
    await cap.snap(page, S, 'w', { wait: 300 });            // with the "live" toast
    const { rows: [live] } = await d.pool.query('SELECT slug FROM showrooms WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1', [d.abebe.id]);
    const url = `${WEB}/showroom/${live.slug}`;
    // What a visitor (Hanna) sees: on her phone, a computer and a tablet.
    const visit = await cap.page(d.hanna);
    await visit.goto(url, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    await cap.snap(visit, S, 'x');
    await visit.context().close();
    for (const [n, w, h] of [['pc', 1280, 800], ['tab', 820, 1180]]) {
      const p2 = await cap.page(d.hanna, { viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
      await p2.goto(url, { waitUntil: 'networkidle' });
      await settle(p2, 1500);
      await p2.screenshot({ path: path.join(SHOTS, S, `${n}.png`) });
      await p2.context().close();
    }
    await deviceStill(path.join(SHOTS, S));
  });

  // ── 7 · It appears in the Business feed; anyone can scan the QR code ──
  await step('g-feed', d.hanna, async (page, S) => {
    await feedTop(page);
    await tab(page, 'Business').dispatchEvent('click');
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    const card = visible(page.getByText('Abebe Store'));
    await card.waitFor({ timeout: 15000 });
    await scrollTo(page, card, 140);
    await cap.snap(page, S, 'b', { wait: 900 });
  });
  await step('g-qr', d.abebe, async (page, S) => {
    const { rows: [live] } = await d.pool.query('SELECT id FROM showrooms WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1', [d.abebe.id]);
    await page.goto(`${WEB}/showrooms/${live.id}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const qr = btn(page, 'QR Code');
    await cap.mark(page, S, 'qr', qr, { scroll: false });
    await qr.click();
    await settle(page, 1200);
    await cap.snap(page, S, 'b');
  });

  // ── 8 · Customers order and message; they pay you directly; you confirm ──
  await step('g-buyers', d.kebede, async (page, S) => {
    const { rows: [live] } = await d.pool.query('SELECT slug FROM showrooms WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1', [d.abebe.id]);
    await page.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const buy = visible(page.getByRole('button', { name: 'Buy Now' }));
    await scrollTo(page, buy, 330);
    await cap.snap(page, S, 'a');
    await cap.mark(page, S, 'buy', buy, { scroll: false });
    await buy.click();
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const go = visible(page.getByRole('button', { name: 'Continue' }));
    await cap.mark(page, S, 'continue', go, { scroll: false });
    await go.click();
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    await page.locator('#buyer-phone').fill('+251 912 345 678');
    await page.locator('#buyer-email').fill('kebede@example.com');
    await page.locator('#buyer-address').fill('Bole, near the bank');
    const note = page.locator('#buyer-notes');
    await note.fill('Please deliver tomorrow morning. Thank you!');
    const send = visible(page.getByRole('button', { name: 'Send request' }));
    await send.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'd', { wait: 600 });
    await cap.mark(page, S, 'send', send, { scroll: false });
    await send.click();
    await visible(page.getByText('Request sent')).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'e', { wait: 900 });
  });

  // The seller: confirm the price, then confirm the payment that came straight to him.
  await step('g-sales', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/orders`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const ok = visible(page.getByRole('button', { name: 'Confirm at this price' }));
    await scrollTo(page, ok, 420);
    const price = visible(page.getByPlaceholder(/Price per item/));
    await cap.mark(page, S, 'priceBox', price, { scroll: false });
    await price.pressSequentially('450', { delay: 40 });
    await cap.snap(page, S, 'b', { wait: 500 });
    await cap.mark(page, S, 'price', ok, { scroll: false });
    await ok.click();
    await settle(page, 1200);
    await cap.snap(page, S, 'c');
    // Kebede pays Abebe by telebirr and taps "I paid" on his order page.
    await d.pool.query(`UPDATE orders SET status = 'payment_reported' WHERE buyer_id = $1`, [d.kebede.id]);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 1500);
    const paid = visible(page.getByRole('button', { name: 'Confirm payment received' }));
    await scrollTo(page, paid, 420);
    await cap.snap(page, S, 'd');
    await cap.mark(page, S, 'paid', paid, { scroll: false });
    await paid.click();
    await settle(page, 1200);
    await cap.snap(page, S, 'e', { wait: 300 });
  });

  // The hotel's own website: photos, rooms and prices, book, and the reply in Messages.
  await step('g-hotel', d.hanna, async (page, S) => {
    const h = d.hotels[0];
    await page.goto(`${WEB}/showroom/${h.site.slug}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const rooms = visible(page.getByTestId('room-card'));
    await scrollTo(page, page.getByRole('heading', { name: /rooms/i }).first(), 70);
    await cap.snap(page, S, 'b', { wait: 900 });
    const check = visible(page.getByRole('button', { name: 'Check availability' }));
    await rooms.waitFor();
    await cap.mark(page, S, 'book', check, { scroll: false });
    await check.dispatchEvent('click');
    const sheet = page.getByRole('dialog');
    await sheet.waitFor();
    await cap.snap(page, S, 'c', { wait: 1200 });
    const phone = sheet.locator('#booking-phone');
    await phone.fill('+251 911 234 567');
    await sheet.locator('#booking-email').fill('hanna@example.com');
    await page.waitForTimeout(400);
    const send = visible(sheet.getByRole('button', { name: 'Send booking request' }));
    await send.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'd', { wait: 900 });
    await cap.mark(page, S, 'send', send, { scroll: false });
    await send.dispatchEvent('click');
    await visible(sheet.getByText('Booking request sent')).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'e', { wait: 900 });
    await d.dm(h.owner, d.hanna, 'Thank you, Hanna! Your room is booked. See you soon 🙂', h.id);
    await page.goto(`${WEB}/messages`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'f');
    const conv = visible(page.getByText(h.name)).first();
    await cap.mark(page, S, 'conv', conv, { scroll: false });
    await conv.click();
    await settle(page, 1500);
    await cap.snap(page, S, 'g');
  });
  // ═══════════════ Builder video (scenes/builder.html): Tana Guest House ═══════════════
  const HOSP = `${WEB}/showroom/create?step=3&category=Hospitality+%26+Tourism`;

  // bStart: what you are building → a ready template in one tap, or from scratch.
  await step('b-start', d.tana, async (page, S) => {
    await page.goto(`${WEB}/showroom/create`, { waitUntil: 'networkidle' });
    await settle(page, 1200);
    await cap.snap(page, S, 'a');
    const cat = visible(page.getByRole('button', { name: /^Hospitality & Tourism/ }));
    await into(cat, 300);
    await cap.snap(page, S, 'b');
    await cap.mark(page, S, 'cat', cat, { scroll: false });
    await cat.click();
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    const tpl = visible(page.getByText('Hotel Guesthouse'));
    await cap.mark(page, S, 'tpl', tpl, { scroll: false });
    await cap.mark(page, S, 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), { scroll: false });
    await tpl.click();
    await settle(page, 1500);
    const go = visible(page.getByRole('button', { name: /^Customize/ }));
    await cap.mark(page, S, 'go', go, { scroll: false });
    await cap.snap(page, S, 'd');
    await go.click();
    await settle(page, 2000);
    await tab(page, 'Preview').click();
    await settle(page, 1500);
    await cap.snap(page, S, 'e');
    await page.mouse.move(180, 420);
    await page.mouse.wheel(0, 520);
    await page.waitForTimeout(900);
    await cap.snap(page, S, 'f');
  });

  // Rooms with a photo and a price (the Rooms page), then a new price in seconds.
  await step('b-rooms', d.tana, async (page, S) => {
    await page.goto(`${WEB}/business/rooms`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const add = btn(page, 'Add a room type');
    await cap.mark(page, S, 'add', add, { scroll: false });
    await add.click();
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'b');
    await page.locator('#room-name').pressSequentially('Lake view room', { delay: 20 });
    await page.locator('#room-price').fill('2400');
    await page.locator('#room-desc').fill('Big window, breakfast included.');
    await page.locator('input[type=file]').first().setInputFiles(IMG_FILE('room2'));
    await page.getByText('Uploading…').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1200);
    const save = btn(page, 'Save room');
    await save.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'c');
    await cap.mark(page, S, 'save', save, { scroll: false });
    await save.click();
    await settle(page, 1500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(page, S, 'd', { wait: 600 });
    const edit = visible(page.getByRole('button', { name: 'Edit Standard room' }));
    await cap.mark(page, S, 'edit', edit, { scroll: false });
    await edit.click();
    await page.waitForTimeout(600);
    const price = page.locator('#room-price');
    await price.scrollIntoViewIfNeeded();
    await cap.mark(page, S, 'price', price, { scroll: false });
    await cap.snap(page, S, 'e');
    await price.fill('1500');
    await cap.snap(page, S, 'f', { wait: 400 });
    await btn(page, 'Save room').click();
    await settle(page, 1500);
    await cap.snap(page, S, 'g', { wait: 600 });
  });

  // From scratch: add pieces, fill them, change them, colour, publish, update.
  await step('b-build', d.tana, async (page, S) => {
    await page.goto(HOSP, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await tab(page, 'Sections').click();
    await page.waitForTimeout(700);
    // Off camera: empty the page, so it is built piece by piece.
    for (let i = 0; i < 12; i++) {
      const rm = page.locator('button[aria-label^="Remove "]').filter({ visible: true }).first();
      if (!(await rm.count())) break;
      await rm.click();
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 'a', { wait: 500 });
    const pieces = [['b', 'Top of your page'], ['c', 'Rooms & booking'], ['d', 'Photos'], ['e', 'Price list'], ['f', 'Contact']];
    for (const [n, label] of pieces) {
      const add = visible(page.getByRole('button', { name: `Add ${label}`, exact: true }));
      await into(add, 400);
      await cap.mark(page, S, `add${n}`, add, { scroll: false });
      await cap.snap(page, S, `${n}0`, { wait: 300 });
      await add.click();
      await page.waitForTimeout(700);
      await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
      await cap.snap(page, S, n, { wait: 400 });
    }
    await cap.mark(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await tab(page, 'Preview').click();
    await settle(page, 1500);
    await cap.snap(page, S, 'g');
    // Fill: a photo, the name, the rooms (from the Rooms page, already there).
    await tab(page, 'Edit').click();
    await page.waitForTimeout(800);
    const addPhoto = visible(page.getByRole('button', { name: /^Add photo$/ }));
    await into(addPhoto, 380);
    await cap.mark(page, S, 'photo', addPhoto, { scroll: false });
    await cap.snap(page, S, 'h');
    await addPhoto.click();
    await page.waitForTimeout(500);
    await page.locator('input[type=file]').first().setInputFiles(IMG_FILE('hotel3'));
    await page.getByText('Uploading…').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    await cap.snap(page, S, 'i');
    const name = visible(page.getByLabel('Business name'));
    await into(name, 380);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await cap.snap(page, S, 'j');
    await name.pressSequentially('Tana Guest', { delay: 20 });
    await cap.snap(page, S, 'k', { wait: 500 });
    await name.pressSequentially(' House', { delay: 20 });
    await visible(page.getByLabel('One line about you')).pressSequentially('Quiet rooms near Bole, breakfast included', { delay: 10 });
    await cap.snap(page, S, 'l', { wait: 700 });
    await tab(page, 'Preview').click();
    await settle(page, 1500);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 'm', { wait: 500 });
    await page.mouse.move(180, 420);
    await page.mouse.wheel(0, 330);
    await page.waitForTimeout(900);
    await cap.snap(page, S, 'n');                      // the rooms with photo and price
    // Change: move Photos up, delete Price list, add Today's offer.
    await tab(page, 'Sections').click();
    await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 'o', { wait: 400 });
    const up = visible(page.getByRole('button', { name: 'Move Photos up' }));
    await cap.mark(page, S, 'up', up, { scroll: false });
    await up.click();
    await cap.snap(page, S, 'p', { wait: 600 });
    const del = visible(page.getByRole('button', { name: 'Remove Price list' }));
    await cap.mark(page, S, 'del', del, { scroll: false });
    await del.click();
    await cap.snap(page, S, 'q', { wait: 600 });
    const offer = visible(page.getByRole('button', { name: "Add Today's offer", exact: true }));
    await into(offer, 400);
    await cap.mark(page, S, 'offer', offer, { scroll: false });
    await cap.snap(page, S, 'r');
    await offer.click();
    await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 's', { wait: 400 });
    // Style: a colour.
    await tab(page, 'Preview').click();
    await settle(page, 900);
    await page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
    await cap.snap(page, S, 't', { wait: 500 });
    const style = btn(page, 'Style: colours and lettering');
    await cap.mark(page, S, 'style', style, { scroll: false });
    await style.click();
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'u');
    const blue = visible(page.getByRole('button', { name: 'Colour 5', exact: true }));
    await cap.mark(page, S, 'colour', blue, { scroll: false });
    await blue.click();
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'v');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'w');
    // Publish.
    const pub = btn(page, 'Publish');
    await cap.mark(page, S, 'publish', pub, { scroll: false });
    await pub.click();
    await page.waitForURL(/\/showrooms\//, { timeout: 30000 });
    await cap.snap(page, S, 'x', { wait: 300 });
    const { rows: [live] } = await d.pool.query('SELECT id, slug FROM showrooms WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1', [d.tana.id]);
    const url = `${WEB}/showroom/${live.slug}`;
    // Visitors: the live site on a phone, a computer and a tablet; a guest books a room.
    const visit = await cap.page(d.hanna);
    await visit.goto(url, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    await cap.snap(visit, S, 'y');
    const check = visible(visit.getByRole('button', { name: 'Check availability' }));
    await scrollTo(visit, check, 420);
    await cap.snap(visit, S, 'z1');
    await cap.mark(visit, S, 'book', check, { scroll: false });
    await check.dispatchEvent('click');
    await visit.getByRole('dialog').waitFor();
    await visit.locator('#booking-email').fill('hanna@example.com');
    await cap.snap(visit, S, 'z2', { wait: 1000 });
    await visit.context().close();
    for (const [n, w, h] of [['pc', 1280, 800], ['tab', 820, 1180]]) {
      const p2 = await cap.page(d.hanna, { viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
      await p2.goto(url, { waitUntil: 'networkidle' });
      await settle(p2, 1500);
      await p2.screenshot({ path: path.join(SHOTS, S, `${n}.png`) });
      await p2.context().close();
    }
    fs.copyFileSync(path.join(SHOTS, S, 'y.webp'), path.join(SHOTS, S, 'x2.webp'));
    await deviceStill(path.join(SHOTS, S), 'y.webp');
    // A week later: change a photo, tap Update.
    await page.goto(`${WEB}/showrooms/${live.id}`, { waitUntil: 'networkidle' });
    await settle(page, 1200);
    const edit = btn(page, 'Edit');
    await cap.mark(page, S, 'edit', edit, { scroll: false });
    await cap.snap(page, S, 'u1');
    await edit.click();
    await settle(page, 2500);
    await tab(page, 'Edit').click().catch(() => {});
    await page.waitForTimeout(800);
    const change = visible(page.getByRole('button', { name: /Change photo/ }));
    await into(change, 380);
    await cap.mark(page, S, 'change', change, { scroll: false });
    await cap.snap(page, S, 'u2');
    await change.click();
    await page.waitForTimeout(400);
    await page.locator('input[type=file]').first().setInputFiles(IMG_FILE('pool'));
    await page.getByText('Uploading…').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    await cap.snap(page, S, 'u3');
    const upd = btn(page, 'Update');
    await cap.mark(page, S, 'update', upd, { scroll: false });
    await upd.click();
    await page.waitForURL(/\/showrooms\//, { timeout: 30000 });
    await cap.snap(page, S, 'u4', { wait: 300 });
  });

} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
