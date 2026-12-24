/**
 * Real screens for the feature clip "Track an order" (scenes/track.html),
 * LOCAL stack only: a courier makes a tracking number and moves it on, a
 * customer follows it on the courier's website, and a guest who booked with
 * no account follows the booking from its private link while the owner confirms.
 * Each step saves stills to shots/t2-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-track.mjs
 *   node scripts/promo/real/capture-track.mjs t2-deliver,t2-track   # only these
 * PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 *
 * Seeded here, on top of seed.mjs (all fictional, deleted again by cleanup()):
 * Bole Express (Ruth), a courier with a website holding "Track your delivery",
 * and Simien Trek Tours (Meron), whose tour a guest books.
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
import { makeImages, IMG } from './images.mjs';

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
    const why = e.message.split('\n').filter((l) => /waiting for|Timeout|Error|Expected|locator/.test(l)).slice(0, 3).join(' | ') || e.message.split('\n')[0].slice(0, 200);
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

// ── Seeded here: one business per kind, each with a published website ──
const q = (sql, args) => d.pool.query(sql, args);
const HERE = { lat: 8.9956, lng: 38.7869 };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
async function business(owner, name, category, description, color, km, bearing) {
  const lat = HERE.lat + (km / 111) * Math.cos(bearing), lng = HERE.lng + (km / 111) * Math.sin(bearing);
  const { rows: [b] } = await q(
    `INSERT INTO businesses (owner_id,business_name,business_category,business_description,visibility,business_theme_color,latitude,longitude,business_address)
     VALUES ($1,$2,$3,$4,'public',$5,$6,$7,'Bole, Addis Ababa') RETURNING id`, [owner.id, name, category, description, color, lat, lng]);
  await q(`INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await q(`INSERT INTO business_payment_accounts (business_id,method,provider_name,account_name,account_number,instructions,is_active,sort_order)
     VALUES ($1,'mobile_money','telebirr',$2,'0900 000 000','Demo account for the promo video.',TRUE,0)`, [b.id, `${name} (demo)`]);
  return b.id;
}
async function site(owner, bizId, title, description, category, color, sections, cover) {
  return (await q(
    `INSERT INTO showrooms (owner_id,business_id,title,description,category,sections,status,slug,theme_color,cover_image)
     VALUES ($1,$2,$3,$4,$5,$6,'published',$7,$8,$9) RETURNING id, slug`,
    [owner.id, bizId, title, description, category, JSON.stringify(sections), `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.tag}`, color, IMG(cover)])).rows[0];
}
const hero = (title, subtitle, a, b) => ({ type: 'hero', title, subtitle, heroBg: a, heroBg2: b });
const person = (name) => d.people.find(([u]) => u.name === name)[0];

// Tours: Meron's trekking company, a 3-day Simien trek with two departures.
const tourBiz = await business(d.meron, 'Simien Trek Tours', 'Hospitality & Tourism', 'Guided treks in the Simien Mountains.', '#15803d', 1.2, 0.4);
const { rows: [trek] } = await q(`INSERT INTO tours (business_id,name,description,itinerary,included,days,price_per_person,photo_url)
  VALUES ($1,'Simien Mountains trek','Walk with a local guide and see the gelada monkeys.','Day 1: Debark to Sankaber. Day 2: Geech. Day 3: Chenek and back.','Guide, scout, camping and meals',3,6500,$2) RETURNING id`, [tourBiz, IMG('simien')]);
await q(`INSERT INTO tour_departures (tour_id,start_date,seats) VALUES ($1,$2,12),($1,$3,12)`, [trek.id, day(9), day(23)]);
const tourSite = await site(d.meron, tourBiz, 'Simien Trek Tours', 'Guided treks in the Simien Mountains.', 'Hospitality & Tourism', '#15803d', [
  hero('Simien Trek Tours', 'Guided treks in the Simien Mountains', '#15803d', '#14532d'),
  { type: 'tours', toursTitle: 'Our tours', toursDesc: 'Pick a date and book your seats.' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Mon–Sat 8:00–18:00' },
], 'trek');

// Courier: Ruth's Bole Express, with "Track your delivery" on its website.
const ruth = person('Ruth Assefa');
const courierBiz = await business(ruth, 'Bole Express', 'Transport & Logistics', 'Parcels across Addis and to Adama, same day.', '#c2410c', 1.0, 0.9);
const courierSite = await site(ruth, courierBiz, 'Bole Express', 'Parcels across Addis and to Adama, same day.', 'Transport & Logistics', '#c2410c', [
  hero('Bole Express', 'Parcels across Addis and to Adama, same day', '#c2410c', '#7c2d12'),
  { type: 'parcel_tracking', trackTitle: 'Track your delivery', trackDesc: 'Type the number on your receipt.' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Mon–Sat 7:00–19:00' },
], 'parcel');

const extraCleanup = async () => {};
const siteUrl = (s) => `${WEB}/showroom/${s.slug}`;
const state = {};

/** The join sheet a guest sees on a website: continue as a guest, off camera. */
async function asGuest(page) {
  const go = visible(page.getByRole('button', { name: /Continue as guest/ }));
  await go.waitFor({ timeout: 15000 });
  await go.click();
  await page.waitForTimeout(800);
}

try {
  // ── 1 · The courier makes a tracking number and moves it on ──
  await step('t2-deliver', () => cap.page(ruth), async (page, S) => {
    await page.goto(`${WEB}/business/deliveries`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    await typeIn(page, S, 'b', page.getByLabel(/Your note/), ['Bole → Adama, ', '2 boxes']);
    await page.evaluate(() => document.activeElement?.blur());
    await spotTap(page, S, 'c', 'new', page.getByRole('button', { name: 'New tracking number' }));
    const row = page.getByRole('button', { name: /^Remove / });
    await row.waitFor({ timeout: 15000 });
    state.ref = (await q('SELECT ref FROM parcel_trackings WHERE business_id = $1', [courierBiz])).rows[0].ref;
    await page.waitForTimeout(3500); // the "made" toast goes
    await spotTap(page, S, 'd', 'picked', visible(page.getByRole('button', { name: 'Picked up', exact: true })));
    await page.waitForTimeout(1500);
    await spotTap(page, S, 'e', 'way', visible(page.getByRole('button', { name: 'On the way', exact: true })));
    await page.waitForTimeout(1500);
    await cap.snap(page, S, 'f', { wait: 300 });
    const st = (await q('SELECT status FROM parcel_trackings WHERE ref = $1', [state.ref])).rows[0].status;
    console.log('  status:', st, state.ref);
    if (!/way/.test(st)) throw new Error(`Expected on the way, got ${st}`);
  });

  // ── 2 · The customer follows it on the courier's website ──
  await step('t2-track', () => cap.guest(), async (page, S) => {
    if (!state.ref) throw new Error('Needs t2-deliver first');
    await page.goto(siteUrl(courierSite), { waitUntil: 'networkidle' });
    await asGuest(page);
    const box = page.locator('#track-ref');
    await box.evaluate((el) => { el.spellcheck = false; }); // no red squiggle under the number on camera
    await spot(page, S, 'a', 'box', box);
    await typeIn(page, S, 'b', box, [state.ref.slice(0, 5) + ' ', state.ref.slice(5)]);
    await page.evaluate(() => document.activeElement?.blur());
    await controls(page, 'track form');
    await spotTap(page, S, 'c', 'track', visible(page.getByTestId('track-form').getByRole('button')));
    await page.waitForURL(/\/track\//, { timeout: 15000 });
    await settle(page, 1500);
    await cap.snap(page, S, 'd', { wait: 300 });
    if (DEBUG) console.log('  track page:', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 400));
  });

  // ── 3 · A guest books with no account and opens the private link ──
  await step('t2-guest', () => cap.guest(), async (page, S) => {
    await page.goto(siteUrl(tourSite), { waitUntil: 'networkidle' });
    await asGuest(page);
    await spotTap(page, S, 'a', 'book', visible(page.getByRole('button', { name: 'Book seats', exact: true })));
    const box = visible(page.getByRole('dialog'));
    await box.waitFor();
    await box.getByLabel('Full name', { exact: true }).fill('Selam Girma');
    await box.getByLabel('Email', { exact: true }).fill('selam@example.com');
    await page.evaluate(() => document.activeElement?.blur());
    await cap.snap(page, S, 'b', { wait: 300 });
    const phone = box.getByLabel('Phone', { exact: true });
    await phone.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await typeIn(page, S, 'c', phone, ['+251 922 ', '345 678']);
    await spotTap(page, S, 'd', 'send', visible(box.getByRole('button', { name: 'Send booking request' })));
    await visible(page.getByText('Booking request sent', { exact: true })).waitFor({ timeout: 15000 });
    await spotTap(page, S, 'e', 'view', visible(page.getByRole('link', { name: 'View my booking' }).or(page.getByRole('button', { name: 'View my booking' }))));
    await page.waitForURL(/\/order\//, { timeout: 15000 });
    state.orderUrl = page.url();
    await settle(page, 1500);
    await cap.snap(page, S, 'f', { wait: 300 });
    await controls(page, 'order page');
    if (DEBUG) { console.log('  order page:', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 900)); await page.screenshot({ path: path.join(DEBUG, 'z-order.png'), fullPage: true }); }
  });

  // ── 4 · The owner confirms; the guest's link shows how to pay ──
  await step('t2-confirm', () => cap.page(d.meron), async (page, S) => {
    if (!state.orderUrl) throw new Error('Needs t2-guest first');
    await page.goto(`${WEB}/orders`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await spotTap(page, S, 'a', 'confirm', visible(page.getByRole('button', { name: 'Confirm at this price' })));
    await page.waitForTimeout(2500);
    await cap.snap(page, S, 'b', { wait: 300 });
    const g = await cap.guest();
    try {
      // The guest's link now says how to pay; they pay by telebirr and type the reference.
      await g.goto(state.orderUrl, { waitUntil: 'networkidle' });
      await settle(g, 1500);
      const ref = g.getByLabel('Transaction reference (optional)');
      await spot(g, S, 'c', 'ref', ref);
      await typeIn(g, S, 'd', ref, ['TB8K2', 'M49QX']);
      await g.evaluate(() => document.activeElement?.blur());
      await spotTap(g, S, 'e', 'paid', visible(g.getByRole('button', { name: "I've paid" })));
      await g.waitForTimeout(2500);
      await cap.snap(g, S, 'f', { wait: 300 });
      if (DEBUG) console.log('  after paid:', (await g.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500));
      // The owner sees the payment and confirms it.
      await page.reload({ waitUntil: 'networkidle' });
      await settle(page, 2000);
      await spotTap(page, S, 'g', 'received', visible(page.getByRole('button', { name: 'Confirm payment received' })));
      await page.waitForTimeout(2500);
      await cap.snap(page, S, 'h', { wait: 300 });
      // The guest's link shows it confirmed.
      await g.reload({ waitUntil: 'networkidle' });
      await settle(g, 1500);
      await g.evaluate(() => window.scrollTo(0, 0));
      await cap.snap(g, S, 'i', { wait: 300 });
      if (DEBUG) console.log('  confirmed:', (await g.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500));
      const { rows: [o] } = await q('SELECT status FROM orders WHERE business_id = $1 ORDER BY created_at DESC LIMIT 1', [tourBiz]);
      if (o?.status !== 'paid') throw new Error(`Expected the booking to be paid, got ${o?.status}`);
    } finally { await g.context().close(); }
  });
} finally {
  await extraCleanup().catch(() => {});
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
