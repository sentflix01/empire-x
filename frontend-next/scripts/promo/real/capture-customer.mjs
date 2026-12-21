/**
 * Real screens for video 3, "For customers" (scenes/customer.html), LOCAL
 * stack only. Kebede (seed.mjs) lives his day on the app: the For You feed
 * (react, comment, save, share to a friend), the Business feed, the Nearby
 * map, Search with sort (cheapest, nearest, stars), shopping a supermarket's
 * website without going there (cart, order, "I've paid", tracking, a
 * review), a hotel room, food from two menus, a salon appointment, and the
 * helpers (price-drop alert, Saved, notifications, Explore, invite a friend).
 * Each step saves stills to shots/c-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-customer.mjs
 *   node scripts/promo/real/capture-customer.mjs c-social,c-biz   # only these
 * Every run seeds the demo data again, so the steps do not depend on each
 * other. PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 * Seller actions Kebede cannot see happen (confirming the payment, the
 * delivery updates) are written straight to the local database, as the
 * owner video shows the seller's side.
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
/** The public site's address, shown in a shared link instead of the local test server's. */
const PUBLIC_ORIGIN = 'https://nodbusiness.vercel.app';
const DEBUG = process.env.PROMO_DEBUG;

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();
const btn = (page, name, exact = true) => visible(page.getByRole('button', { name, exact }));
/** Scrolls the page so `loc` starts `off` px from the top of the screen. */
const at = async (page, loc, off = 160) => {
  await loc.evaluate((el, off) => window.scrollBy(0, el.getBoundingClientRect().top - off), off);
  await page.waitForTimeout(350);
};
const closeToasts = async (page) => {
  const x = page.getByRole('button', { name: /close toast/i });
  for (let k = await x.count(); k > 0; k -= 1) await x.first().click().catch(() => {});
};
async function step(name, user, fn, opts = {}) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await cap.page(user, opts);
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
/** A tall picture of the whole page from the top (for a smooth pan), after loading everything in it. */
async function tall(page, S, name, max = 30) {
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
/** The post card around a text in the For You feed. */
const postCard = (page, text) => visible(page.getByText(text)).locator("xpath=ancestor::div[.//button[starts-with(@aria-label,'React to')]][1]");
const site = (s) => `${WEB}/showroom/${s.slug}`;
const [fresh, sunshine] = d.markets;
const [habesha, mamas] = d.kitchens;

try {
  // ── 1 · Social life: the For You feed; react, comment, save, share to a friend ──
  await step('c-social', d.kebede, async (page, S) => {
    const chat = await d.dm(d.hanna, d.kebede, 'Hi Kebede! Did you see Ruth’s flowers? 🌻');
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 2500);
    await cap.snap(page, S, 'a');
    await tall(page, S, 'tall');
    const card = postCard(page, 'My sunflowers finally opened');
    await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 64));
    await cap.snap(page, S, 'b', { wait: 700 });
    await cap.tap(page, S, 'react', visible(card.locator("button[aria-label^='React to']")), { scroll: false });
    await page.waitForTimeout(500);
    await cap.snap(page, S, 'c', { wait: 300 });
    await cap.tap(page, S, 'love', visible(page.getByRole('group', { name: /React/i }).getByRole('button').nth(0)), { scroll: false });
    await cap.snap(page, S, 'd', { wait: 700 });
    await cap.tap(page, S, 'comments', visible(card.getByRole('button', { name: /^View comments/ })), { scroll: false });
    const box = visible(page.getByPlaceholder('Write a comment...'));
    await box.waitFor({ timeout: 15000 });
    await box.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'e', { wait: 600 });
    await cap.mark(page, S, 'box', box, { scroll: false });
    await typeIn(page, S, 'f', box, ['So', ' beautiful,', ' Ruth! 🌻']);
    await cap.tap(page, S, 'send', visible(page.getByRole('button', { name: 'Post comment' })), { scroll: false });
    await cap.snap(page, S, 'g', { wait: 1200 });
    // Save it (a double tap on the bookmark) and share it.
    await card.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 64));
    const save = visible(card.getByRole('button', { name: /bookmark/ }));
    await cap.snap(page, S, 'h0', { wait: 500 });
    await cap.mark(page, S, 'save', save, { scroll: false });
    await save.dblclick();
    await card.getByRole('button', { name: 'Double-click to remove bookmark' }).waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'h', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'share', visible(card.getByRole('button', { name: 'Share' })), { scroll: false });
    await visible(page.getByText(/Link copied/)).waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'i', { wait: 400 });
    // The copied link is the local test server's (localhost). A viewer must never
    // see that, so the same post's link is shown on the public site's address,
    // the default postLink() in lib/socialApi.ts uses. The post id stays real.
    const copied = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    const link = `${PUBLIC_ORIGIN}${copied.pathname}${copied.search}`;
    // To Hanna in Messages.
    await page.goto(`${WEB}/messages`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'j');
    await cap.tap(page, S, 'hanna', visible(page.getByText(d.hanna.name, { exact: true })), { scroll: false });
    await page.waitForURL(new RegExp(`/messages/${chat}`), { timeout: 20000 });
    await settle(page, 1500);
    await cap.snap(page, S, 'k');
    const msg = visible(page.getByPlaceholder('Message', { exact: true }));
    await cap.tap(page, S, 'msg', msg, { scroll: false });
    await msg.fill(`Look! ${link}`);
    await cap.snap(page, S, 'l', { wait: 400 });
    await cap.tap(page, S, 'sendMsg', btn(page, 'Send message'), { scroll: false });
    await cap.snap(page, S, 'm', { wait: 1500 });
  }, { permissions: ['clipboard-read', 'clipboard-write'] });

  // ── 2 · The Business feed: scroll many businesses; save one; visit ──
  await step('c-biz', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a0');
    await cap.tap(page, S, 'tab', visible(page.getByRole('tab', { name: /Business/ })), { scroll: false });
    await settle(page, 2500);
    await cap.snap(page, S, 'a');
    await tall(page, S, 'tall');
    const name = visible(page.getByText(fresh.name, { exact: true }));
    await name.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.snap(page, S, 'b', { wait: 900 });
    const card = name.locator("xpath=ancestor::*[.//a[contains(., 'Visit')]][1]");
    const save = visible(card.getByRole('button', { name: /bookmark/ }));
    await cap.mark(page, S, 'save', save, { scroll: false });
    await save.dblclick();
    await card.getByRole('button', { name: 'Double-click to remove bookmark' }).waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'c', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'visit', visible(card.getByRole('link', { name: /Visit/ })), { scroll: false });
    await page.waitForURL(/\/showroom\//, { timeout: 30000 });
    await cap.snap(page, S, 'd', { wait: 2000 });
    await tall(page, S, 'site');
  });

  // ── 3 · Nearby: the map of what is around him ──
  await step('c-nearby', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.tap(page, S, 'chip', btn(page, 'Nearby'), { scroll: false });
    await page.locator('.leaflet-container').first().waitFor({ timeout: 30000 });
    await settle(page, 3000);
    await cap.snap(page, S, 'a');
    const q = visible(page.getByPlaceholder(/Search product, shop/));
    await cap.tap(page, S, 'search', q, { scroll: false });
    await typeIn(page, S, 'b', q, ['mi', 'lk']);
    await cap.tap(page, S, 'go', btn(page, 'Go'), { scroll: false });
    await page.locator('.leaflet-marker-icon').first().waitFor({ timeout: 30000 });
    await settle(page, 2500);
    await cap.snap(page, S, 'c');
    // A shop's pin (not his own): hover each until a shop's preview shows.
    const pins = page.locator('.leaflet-marker-icon').filter({ visible: true });
    let found = false;
    for (let k = 0, n = await pins.count(); k < n && !found; k += 1) {
      await pins.nth(k).hover();
      await page.waitForTimeout(700);
      found = await page.locator('.leaflet-container').getByText(/Market/).first().isVisible().catch(() => false);
      if (found) await cap.mark(page, S, 'pin', pins.nth(k), { scroll: false });
    }
    if (!found) throw new Error('no shop pin preview');
    await settle(page, 800);
    await cap.snap(page, S, 'd');
    await smoothScroll(page, 520, 700);
    await cap.snap(page, S, 'e', { wait: 1200 });
    await smoothScroll(page, 420, 700);
    await cap.snap(page, S, 'f', { wait: 1200 });
  });

  // ── 4 · Search and compare: cheapest first, nearest first, stars ──
  await step('c-search', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/search`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    const q = visible(page.getByPlaceholder(/Search people, products/));
    await cap.tap(page, S, 'box', q, { scroll: false });
    await typeIn(page, S, 'b', q, ['mi', 'lk']);
    await q.press('Enter');
    await settle(page, 2500);
    await cap.snap(page, S, 'c');
    await cap.tap(page, S, 'products', visible(page.getByRole('button', { name: /^Products/ })), { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'd');
    await cap.tap(page, S, 'filters', visible(page.getByRole('button', { name: 'Filters' })), { scroll: false });
    await settle(page, 1000);
    await cap.snap(page, S, 'e');
    await cap.tap(page, S, 'cheap', btn(page, /Price: Low/, false));
    await settle(page, 2000);
    await cap.snap(page, S, 'f');
    await smoothScroll(page, 420, 700);
    await cap.snap(page, S, 'g', { wait: 1200 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await cap.tap(page, S, 'near', btn(page, 'Nearest First'));
    await settle(page, 2000);
    await cap.snap(page, S, 'h');
    await smoothScroll(page, 420, 700);
    await cap.snap(page, S, 'i', { wait: 1200 });
    // The shops, with their stars.
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(page, 500);
    await cap.tap(page, S, 'bizTab', visible(page.getByRole('button', { name: /^Businesses/ })));
    await settle(page, 2000);
    await cap.snap(page, S, 'j');
  });

  // ── 5 · A supermarket without going there: shelves, cart, order, pay, tracking ──
  await step('c-market', d.kebede, async (page, S) => {
    await page.goto(site(fresh.site), { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    // The stars: read the reviews first.
    const stars = visible(page.getByRole('link', { name: /^Rated .* verified reviews/ }));
    await cap.tap(page, S, 'stars', stars, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    await smoothScroll(page, 360, 700);
    await cap.snap(page, S, 'b2', { wait: 1000 });
    // The shelves: find milk.
    const find = visible(page.getByRole('searchbox', { name: 'Search products and services' }).or(page.getByLabel('Search products and services')));
    await at(page, find, 200);
    await cap.snap(page, S, 'c', { wait: 800 });
    await cap.tap(page, S, 'find', find, { scroll: false });
    await typeIn(page, S, 'd', find, ['mi', 'lk']);
    await settle(page, 1200);
    await cap.snap(page, S, 'e');
    const milk = visible(page.getByRole('link', { name: /Milk 1 L/ }));
    await cap.tap(page, S, 'milk', milk, { scroll: false });
    await page.waitForURL(/\/products\//, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'f');
    const add = btn(page, 'Add to Cart');
    await at(page, add, 420);
    await cap.snap(page, S, 'g', { wait: 600 });
    await cap.tap(page, S, 'add', add, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'h');
    await closeToasts(page);
    // A second thing: eggs.
    await page.goto(`${WEB}/products/${fresh.products.eggs}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const add2 = btn(page, 'Add to Cart');
    await at(page, add2, 420);
    await cap.snap(page, S, 'i', { wait: 600 });
    await cap.tap(page, S, 'add2', add2, { scroll: false });
    await settle(page, 1000);
    await closeToasts(page);
    // The cart.
    const cart = visible(page.getByRole('link', { name: /cart/i }));
    await cap.tap(page, S, 'cart', cart, { scroll: false });
    await page.waitForURL(/\/cart/, { timeout: 20000 });
    await settle(page, 1800);
    await cap.snap(page, S, 'j');
    const more = visible(page.getByRole('button', { name: /^Increase quantity of Milk/ }));
    await cap.tap(page, S, 'plus', more, { scroll: false });
    await settle(page, 1000);
    await cap.snap(page, S, 'k');
    const out = visible(page.getByRole('button', { name: /^Check out/ }));
    await at(page, out, 420);
    await cap.snap(page, S, 'l', { wait: 500 });
    await cap.tap(page, S, 'checkout', out, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'm');
    await cap.tap(page, S, 'continue', btn(page, 'Continue'), { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'n');
    const phone = page.locator('#buyer-phone');
    if (await phone.count()) await phone.fill('+251 912 345 678');
    const address = page.locator('#buyer-address');
    if (await address.count()) await address.fill('Bole, near the bank');
    const place = visible(page.getByRole('button', { name: /^Place order/ }));
    await place.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'o', { wait: 600 });
    await cap.tap(page, S, 'place', place, { scroll: false });
    await visible(page.getByText('Order placed')).waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'p', { wait: 900 });
    const open = visible(page.getByRole('link', { name: 'Open my order' }));
    await cap.tap(page, S, 'open', open, { scroll: false });
    await page.waitForURL(/\/order\//, { timeout: 20000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'q');
    // He pays the shop with telebirr, then says so.
    const howPay = visible(page.getByText('Pay the business directly'));
    await at(page, howPay, 120);
    await cap.snap(page, S, 'r', { wait: 600 });
    const ref = visible(page.getByLabel(/Transaction reference/));
    await at(page, ref, 300);
    await cap.tap(page, S, 'ref', ref, { scroll: false });
    await typeIn(page, S, 's', ref, ['TB58', '31207']);
    const paid = btn(page, "I've paid");
    await cap.tap(page, S, 'paid', paid);
    await settle(page, 2000);
    await cap.snap(page, S, 't');
    // The shop confirms the payment and sends it (written for the seller).
    const order = (await d.pool.query('SELECT id FROM orders WHERE buyer_id = $1 ORDER BY created_at DESC LIMIT 1', [d.kebede.id])).rows[0];
    await d.pool.query("UPDATE orders SET status = 'shipped' WHERE buyer_id = $1", [d.kebede.id]);
    for (const [i, [st, note]] of [['Packed', 'Your milk and eggs are packed.'], ['Picked Up', 'The driver has your bag.'], ['Out for Delivery', 'Arriving in about 15 minutes.']].entries()) {
      await d.pool.query("INSERT INTO delivery_updates (order_id,status,note,location,created_by,created_at) VALUES ($1,$2,$3,'Bole',$4,NOW() - make_interval(mins => $5))",
        [order.id, st, note, fresh.owner.id, 30 - i * 10]);
    }
    await page.goto(`${WEB}/orders?order=${order.id}`, { waitUntil: 'networkidle' });
    await settle(page, 2500);
    const track = visible(page.getByText('Delivery Tracking'));
    await at(page, track, 200);
    await cap.snap(page, S, 'u', { wait: 800 });
    // Delivered: now he can rate the shop.
    await d.pool.query("INSERT INTO delivery_updates (order_id,status,note,location,created_by) VALUES ($1,'Delivered','Enjoy!','Bole',$2)", [order.id, fresh.owner.id]);
    await d.pool.query("UPDATE orders SET status = 'completed' WHERE buyer_id = $1", [d.kebede.id]);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 2500);
    await at(page, visible(page.getByText('Delivery Tracking')), 200);
    await cap.snap(page, S, 'v', { wait: 800 });
    const rate = visible(page.getByText(/^Rate this business/));
    await at(page, rate, 200);
    await cap.snap(page, S, 'w', { wait: 600 });
    await cap.tap(page, S, 'five', visible(page.getByRole('radio', { name: '5 stars' })), { scroll: false });
    const say = visible(page.getByPlaceholder('What went well? (optional)'));
    await cap.tap(page, S, 'say', say, { scroll: false });
    await typeIn(page, S, 'x', say, ['Fast delivery,', ' fresh milk!']);
    await cap.tap(page, S, 'review', btn(page, 'Send review'), { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'y');
  });

  // ── 6 · A hotel nearby: compare, then ask for a room ──
  await step('c-hotel', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/search`, { waitUntil: 'networkidle' });
    await settle(page, 1200);
    const q = visible(page.getByPlaceholder(/Search people, products/));
    await cap.tap(page, S, 'box', q, { scroll: false });
    await typeIn(page, S, 'a', q, ['ho', 'tel']);
    await q.press('Enter');
    await settle(page, 2000);
    await cap.tap(page, S, 'bizTab', visible(page.getByRole('button', { name: /^Businesses/ })), { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'b');
    await page.goto(site(d.hotels[0].site), { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'c');
    const check = visible(page.getByRole('button', { name: /Check availability/ }));
    await at(page, check, 420);
    await cap.snap(page, S, 'd', { wait: 800 });
    await cap.tap(page, S, 'check', check, { scroll: false });
    await page.locator('#booking-in').waitFor({ timeout: 15000 });
    await settle(page, 1000);
    await cap.snap(page, S, 'e');
    const day = (n) => { const t = new Date(Date.now() + n * 86400000); return t.toISOString().slice(0, 10); };
    await cap.tap(page, S, 'in', page.locator('#booking-in'), { scroll: false });
    await page.locator('#booking-in').fill(day(7));
    await page.locator('#booking-out').fill(day(9));
    await cap.snap(page, S, 'f', { wait: 600 });
    const nameBox = visible(page.getByPlaceholder('Full name'));
    if (!(await nameBox.inputValue())) await nameBox.fill(d.kebede.name);
    const ph = visible(page.getByPlaceholder('Phone'));
    if (!(await ph.inputValue())) await ph.fill('+251 912 345 678');
    const send = visible(page.getByRole('button', { name: 'Send booking request' }));
    await send.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'g', { wait: 600 });
    await cap.tap(page, S, 'send', send, { scroll: false });
    await visible(page.getByText('Booking request sent')).waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'h', { wait: 900 });
  });

  // ── 7 · Food: two menus, two prices; order the cheaper one ──
  await step('c-food', d.kebede, async (page, S) => {
    for (const [k, kitchen] of [['a', habesha], ['b', mamas]]) {
      await page.goto(site(kitchen.site), { waitUntil: 'networkidle' });
      await settle(page, 2000);
      await cap.snap(page, S, `${k}0`);
      const tibs = visible(page.getByText('Beef tibs', { exact: true }));
      await at(page, tibs, 220);
      await cap.snap(page, S, k, { wait: 900 });
    }
    const add = visible(page.getByRole('button', { name: /^Add Beef tibs/ }).or(page.getByRole('button', { name: /^Order/ })));
    await cap.tap(page, S, 'add', add, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'c');
    const view = visible(page.getByRole('button', { name: /^View order/ }).or(page.getByRole('link', { name: /^View order/ })));
    if (await view.count()) {
      await cap.tap(page, S, 'view', view, { scroll: false });
      await settle(page, 1500);
      await cap.snap(page, S, 'd');
    }
  });

  // ── 8 · A service: book the salon for a real free time ──
  await step('c-salon', d.kebede, async (page, S) => {
    await page.goto(site(d.salonSite), { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    const book = visible(page.getByTestId('book-appointment'));
    await at(page, book, 420);
    await cap.snap(page, S, 'b', { wait: 800 });
    await cap.tap(page, S, 'book', book, { scroll: false });
    const sheet = page.getByRole('dialog');
    await sheet.waitFor({ timeout: 15000 });
    await settle(page, 1200);
    await cap.snap(page, S, 'c');
    await cap.tap(page, S, 'braids', visible(sheet.getByRole('radio', { name: /Braids/ })), { scroll: false });
    await cap.snap(page, S, 'd', { wait: 600 });
    const days = sheet.getByTestId('slot-day');
    const day = visible(days.nth(1));
    await day.scrollIntoViewIfNeeded();
    await cap.tap(page, S, 'day', day, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'e');
    const time = visible(sheet.getByTestId('slot-list').getByRole('radio').nth(2));
    await time.scrollIntoViewIfNeeded();
    await cap.tap(page, S, 'time', time, { scroll: false });
    await cap.snap(page, S, 'f', { wait: 600 });
    await cap.tap(page, S, 'continue', visible(sheet.getByRole('button', { name: 'Continue' })));
    await settle(page, 1200);
    const ph = page.locator('#appt-phone');
    if (await ph.count() && !(await ph.inputValue())) await ph.fill('+251 912 345 678');
    await cap.snap(page, S, 'g', { wait: 600 });
    const ok = visible(sheet.getByRole('button', { name: 'Book this time' }));
    await cap.tap(page, S, 'ok', ok);
    await visible(sheet.getByText(/Booked/)).waitFor({ timeout: 20000 });
    await cap.snap(page, S, 'h', { wait: 900 });
  });

  // ── 9 · Helpers: a price-drop alert, Saved, notifications, Explore, invite a friend ──
  await step('c-help', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/products/${sunshine.products.rice}`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    const alert = visible(page.getByRole('button', { name: /Set price drop alert/ }));
    await at(page, alert, 420);
    await cap.snap(page, S, 'b', { wait: 600 });
    await cap.tap(page, S, 'alert', alert, { scroll: false });
    const target = visible(page.getByPlaceholder('Target price (ETB)'));
    await target.waitFor({ timeout: 10000 });
    await cap.tap(page, S, 'target', target, { scroll: false });
    await typeIn(page, S, 'c', target, ['35', '0']);
    await cap.tap(page, S, 'set', btn(page, 'Set'), { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'd');
    await closeToasts(page);
    for (const [k, url] of [['e', '/bookmarks'], ['g', '/notifications'], ['h', '/explore'], ['j', '/referral']]) {
      await page.goto(`${WEB}${url}`, { waitUntil: 'networkidle' });
      await settle(page, 2200);
      await cap.snap(page, S, k);
      if (k === 'e') {
        const alerts = visible(page.getByRole('button', { name: /^Alerts/ }));
        await alerts.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'nearest' }));
        await cap.snap(page, S, 'e2', { wait: 400 });
        await cap.tap(page, S, 'alerts', alerts, { scroll: false });
        await settle(page, 1500);
        await cap.snap(page, S, 'f');
      }
      if (k === 'h') {
        await smoothScroll(page, 520, 800);
        await cap.snap(page, S, 'i', { wait: 1500 });
      }
    }
  });
} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
