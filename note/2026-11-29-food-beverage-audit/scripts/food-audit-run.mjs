/**
 * Food & Beverage audit run (note/2026-11-29-food-beverage-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on three types' Starter sample and records
 *      generic content, whether a menu is included, and shisha wording.
 *   B. From-scratch path: publishes five sites (restaurant, coffee shop,
 *      bakery, catering, tej house) in the section order real sites use and
 *      visits them as a signed-out guest at 1440 and 375 px.
 *   C. Ordering: taps "Order" on a dish and records what happens (one dish
 *      per request? a basket? a pickup time?), plus table booking, catering
 *      request, dish labels and the alcohol note.
 * With FOOD_AFTER=1 the owner also adds delivery areas, a table booking and
 * the guest orders several dishes in one order, books a table for 4 and sends
 * a catering request.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   FOOD_CHROMIUM=/opt/pw-browsers/chromium node note/2026-11-29-food-beverage-audit/scripts/food-audit-run.mjs <out-dir>
 * FOOD_KEEP=1 keeps the test users and sites.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const feRequire = createRequire(path.join(root, 'frontend-next/package.json'));
const beRequire = createRequire(path.join(root, 'backend/package.json'));
const { chromium } = feRequire('playwright');
const { Pool } = beRequire('pg');
const bcrypt = beRequire('bcryptjs');
const jwt = beRequire('jsonwebtoken');

const API = 'http://localhost:3001';
const WEB = 'http://localhost:3002';
const OUT = process.argv[2] || path.join(root, 'note/2026-11-29-food-beverage-audit/evidence/run');
const AFTER = !!process.env.FOOD_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`fb-${label}-${tag}@example.test`, hash, `FB ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `FB ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'restaurant','Food & Beverage',$3,$4,'public','+251911000400','food@example.test','Piassa, Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','FB Audit','0911000400')`, [b.id]);
  return b.id;
}
const token = (id) => jwt.sign({ sub: id, type: 'access', demo: false }, process.env.JWT_SECRET, { expiresIn: '30m', jwtid: crypto.randomUUID() });
async function api(user, method, url, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${token(user.id)}`;
  const res = await fetch(`${API}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const out = { status: res.status, body: await res.json().catch(() => ({})) };
  // "Before you publish" (29 Nov 2026): confirm the site's topics like an owner in Studio, then publish the kept draft.
  if (out.status === 409 && out.body.error === 'acknowledgement_required' && out.body.missing?.length) {
    acknowledgedTopics.push(...out.body.missing);
    const ack = await api(user, 'POST', `/api/businesses/${out.body.businessId}/acknowledgements`, { topics: out.body.missing });
    if (ack.status !== 201) return out;
    const again = await api(user, 'PUT', `/api/showrooms/${out.body.draftId}`, body);
    return method === 'POST' && again.status === 200 ? { ...again, status: 201 } : again;
  }
  return out;
}
const acknowledgedTopics = [];

// Open every day 07:00–22:00 so the run works at any hour of the day.
const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: true, from: '07:00', to: '22:00' }));
const rules = () => week.map((d, i) => ({ weekday: (i + 1) % 7, from: d.from, to: d.to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100040${n}`, email: 'food@example.test', whatsapp: `+25191100040${n}`, location: 'Piassa, Addis Ababa' });
const dish = (category, name, desc, price, tags) => ({ category, name, desc, price, ...(tags ? { tags } : {}) });

/** One type per subcategory where food is ordered; order follows real sites (research §2). */
const SITES = [
  { key: 'restaurant', type: 'Ethiopian Restaurant', sub: 'restaurants-cafes', table: true,
    sections: () => [
      { type: 'hero', title: 'Habesha Kitchen', subtitle: 'Kitfo, tibs and fasting food in Piassa', cta: 'Order now', heroBg: '#7c2d12', heroBg2: '#c2410c' },
      { type: 'menu', menuTitle: 'Menu', dishes: [
        dish('Mains', 'Special kitfo', 'With ayib and gomen', '420 ETB'),
        dish('Mains', 'Beef tibs', 'With injera', '380 ETB', ['Spicy']),
        dish('Fasting', 'Beyaynetu', 'Mixed fasting platter', '250 ETB', ['Fasting (vegan)']),
        dish('Drinks', 'Ethiopian coffee', 'Jebena buna', '60 ETB'),
      ] },
      { type: 'booking', bookingTitle: 'Book a table', bookingDesc: 'Choose a time and how many people.', bookingBtn: 'Book a table' },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(1)] },
  { key: 'coffee', type: 'Coffee Shop', sub: 'restaurants-cafes',
    sections: () => [
      { type: 'hero', title: 'Buna House', subtitle: 'Coffee, tea and pastries', cta: 'Order ahead', heroBg: '#422006', heroBg2: '#92400e' },
      { type: 'menu', menuTitle: 'Coffee and food', dishes: [
        dish('Coffee', 'Macchiato', '', '45 ETB'), dish('Coffee', 'Cappuccino', '', '70 ETB'), dish('Food', 'Chechebsa', 'With honey', '150 ETB'),
      ] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(2)] },
  { key: 'bakery', type: 'Bakery & Pastry', sub: 'drinks-desserts',
    sections: () => [
      { type: 'hero', title: 'Sweet Crumb Bakery', subtitle: 'Bread, cakes and pastries', cta: 'Order a cake', heroBg: '#831843', heroBg2: '#db2777' },
      { type: 'menu', menuTitle: 'Bakery', dishes: [
        dish('Bread', 'Sourdough loaf', '800 g', '160 ETB'), dish('Cakes', 'Birthday cake', 'Order a day ahead', 'From 1,200 ETB'), dish('Pastries', 'Croissant', '', '55 ETB', ['Contains gluten', 'Contains dairy']),
      ] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(3)] },
  { key: 'catering', type: 'Catering Business', sub: 'catering-delivery-classes', catering: true,
    sections: () => [
      { type: 'hero', title: 'Feast Catering', subtitle: 'Weddings, meetings and holidays', cta: 'Ask for a quote', heroBg: '#14532d', heroBg2: '#15803d' },
      { type: 'services', servTitle: 'Packages', services: [{ name: 'Wedding buffet', desc: 'Per guest', price: 'Get Quote' }, { name: 'Office lunch', desc: 'Per box', price: '250 ETB' }] },
      ...(AFTER ? [{ type: 'catering', cateringTitle: 'Ask for a quote', cateringDesc: 'Tell us the date and number of guests.' }] : []),
      contact(4)] },
  { key: 'tej', type: 'Tej & Traditional', sub: 'drinks-desserts', alcohol: true,
    sections: () => [
      { type: 'hero', title: 'Tej Bet Fendika', subtitle: 'Tej, food and music', cta: 'See the menu', heroBg: '#713f12', heroBg2: '#ca8a04' },
      { type: 'menu', menuTitle: 'Menu', dishes: [
        dish('Drinks', 'Tej (bottle)', '', '200 ETB', ['Alcohol 18+']), dish('Food', 'Shiro', '', '180 ETB', ['Fasting (vegan)']),
      ] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(5)] },
];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.FOOD_CHROMIUM ? { executablePath: process.env.FOOD_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Restaurant ${tag}`, 'Ethiopian Restaurant', 'restaurants-cafes');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Ethiopian Restaurant', 'Coffee Shop', AFTER ? 'Lounge & Café' : 'Shisha Lounge']) {
      const q = new URLSearchParams({ step: '3', category: 'Food & Beverage', template: t, sample: 'starter' });
      await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      const body = (await page.locator('body').innerText()) || '';
      note(`template:${t}`, 'Starter shows generic "Signature Plate / Family Combo / Fresh Drink"', /Signature Plate/.test(body) && /Family Combo/.test(body));
      note(`template:${t}`, 'Starter shows invented "500+ customers served"', /500\+/.test(body));
      note(`template:${t}`, 'Starter mentions shisha or hookah', /shisha|hookah|nargile/i.test(body));
      await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (AFTER) {
      await pool.query(`INSERT INTO business_delivery_zones (business_id, name, fee, eta_text, sort_order) VALUES ($1,'Piassa',60,'30–45 min',0), ($1,'Bole',120,'45–60 min',1)`, [bizId]);
      if (site.table) {
        const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name: 'Table reservation', duration_minutes: 90, capacity: 20, is_free: true });
        note(site.key, 'owner adds table booking (free, 20 seats per time)', svc.status, JSON.stringify(svc.body).slice(0, 140));
        const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { parallel: 10, rules: rules() });
        note(site.key, 'owner sets table hours', hours.status);
      }
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    const created = await api(owner, 'POST', '/api/showrooms', { title, category: 'Food & Beverage', business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
    note(site.key, 'site publishes from builder sections', created.status === 201, `${created.status} ${created.body.error || ''}`);
    if (created.status !== 201) continue;

    for (const width of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(`${WEB}/showroom/${created.body.slug}`, { waitUntil: 'networkidle' });
      const guest = page.getByText('Continue as guest');
      if (await visible(guest, 3000)) await guest.click();
      await page.waitForTimeout(1500);
      if (width === 1440) {
        note(site.key, 'page loads', res?.status());
        const ld = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => e.textContent));
        const biz = ld.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean).find((j) => j.name) || {};
        note(site.key, 'search data type', biz['@type'] || 'none');
        const body = (await page.locator('body').innerText()) || '';
        if (site.sections().some((s) => s.type === 'menu')) {
          note(site.key, 'dish labels shown (fasting, spicy, allergens)', (await page.getByTestId('dish-tag').count()) > 0);
          note(site.key, 'menu can add several dishes to one order', (await page.getByTestId('menu-add').count()) > 0);
          if (site.alcohol) note(site.key, 'alcohol 18+ note shown', /18\+/.test(body));
          // What "Order" on a dish does today.
          const orderBtn = page.getByRole('button', { name: /^Order$/ }).first();
          if (await orderBtn.count()) {
            await orderBtn.click();
            await page.waitForTimeout(1500);
            const txt = (await page.locator('body').innerText()) || '';
            note(site.key, 'Order on a dish asks the seller to set the price', /set the price|confirm the price|request/i.test(txt));
            note(site.key, 'guest must sign in to order', /sign in to (continue|send|order)/i.test(txt));
            await page.screenshot({ path: path.join(OUT, `${site.key}-order-1440.png`) });
            await page.keyboard.press('Escape');
          }
          if (AFTER) {
            const adds = page.getByTestId('menu-add');
            const n = await adds.count();
            for (let i = 0; i < Math.min(n, 2); i++) await adds.nth(i).click();
            if (n) await adds.first().click(); // a second of the first dish
            const bar = page.getByTestId('menu-basket-bar');
            note(site.key, 'basket bar shows the items', await visible(bar, 5000), (await bar.textContent().catch(() => '')) || '');
            if (await bar.count()) {
              await bar.click();
              const sheet = page.getByRole('dialog').first();
              await sheet.getByRole('radio', { name: /Pickup/ }).click().catch(() => {});
              const time = sheet.getByTestId('ready-time');
              note(site.key, 'pickup time offered', await visible(time, 5000));
              if (await time.count()) await time.selectOption({ index: 1 }).catch(() => {});
              await sheet.getByLabel('Name').fill('Guest Diner').catch(() => {});
              await sheet.getByLabel('Phone').fill('+251911777888').catch(() => {});
              await sheet.getByLabel('Email').fill(`diner-${site.key}-${tag}@example.test`).catch(() => {});
              note(site.key, 'full price shown before ordering', ((await sheet.textContent()) || '').match(/Total[^0-9]*([\d,]+)/)?.[1] ?? 'none');
              await page.screenshot({ path: path.join(OUT, `${site.key}-basket-1440.png`) });
              await sheet.getByRole('button', { name: /Place order/ }).click().catch(() => {});
              const placed = await visible(sheet.getByText(/Order placed/), 10000);
              note(site.key, 'guest places a multi-dish order', placed);
              if (placed) {
                const { rows: [o] } = await pool.query(`SELECT status, total_price, item_count, ready_at FROM orders WHERE seller_id=$1 AND product_type='menu' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
                note(site.key, 'order stored with lines, ready time and menu prices', o ? `${o.status} · ${o.item_count} lines · ${o.total_price} ETB · ready ${o.ready_at ? 'yes' : 'no'}` : 'none');
              }
              await page.keyboard.press('Escape');
            }
          }
        }
        if (site.table) {
          const btn = page.getByRole('button', { name: /Book a table/ }).first();
          note(site.key, 'table booking button present', (await btn.count()) > 0);
          if (await btn.count()) {
            await btn.click();
            await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            const txt = (await page.locator('body').textContent()) || '';
            note(site.key, 'guest must sign in to book a table', /sign in to (continue|send)/i.test(txt));
            note(site.key, 'number of people asked', (await dlg.getByTestId('party-size').count()) > 0);
            if (AFTER && (await dlg.getByTestId('party-size').count())) {
              await dlg.getByTestId('party-size').selectOption('4');
              for (let d = 1; d < 5 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
                await dlg.locator('[data-testid="slot-day"]').nth(d).click(); await page.waitForTimeout(800);
              }
              const slot = dlg.locator('[data-testid="slot-list"] button').first();
              if (await slot.count()) {
                await slot.click();
                await dlg.getByRole('button', { name: 'Continue' }).click();
                await dlg.getByLabel('Name').fill('Guest Table');
                await dlg.getByLabel('Phone').fill('+251911777999');
                await dlg.getByLabel('Email').fill(`table-${tag}@example.test`);
                await dlg.getByRole('button', { name: /Book this time/ }).click();
                const ok = await visible(dlg.getByText(/Booked/), 10000);
                const { rows: [o] } = await pool.query(`SELECT status, party_size, total_price FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
                note(site.key, 'table for 4 booked (free, confirmed)', ok ? `${o?.status} · ${o?.party_size} people · ${o?.total_price} ETB` : false);
              }
            }
            await page.screenshot({ path: path.join(OUT, `${site.key}-table-1440.png`) });
            await page.keyboard.press('Escape');
          }
        }
        if (site.catering) {
          const form = page.getByTestId('catering-form');
          note(site.key, 'catering request form (date, guests)', (await form.count()) > 0);
          if (AFTER && (await form.count())) {
            const d = new Date(Date.now() + 20 * 86400_000).toISOString().slice(0, 10);
            await form.getByLabel('Event date').fill(d);
            await form.getByLabel('Number of guests').fill('120');
            await form.getByLabel('What would you like?').fill('Wedding buffet, fasting dishes for 30 guests');
            await form.getByLabel('Name').fill('Guest Planner');
            await form.getByLabel('Phone').fill('+251911777000');
            await form.getByLabel('Email').fill(`cater-${tag}@example.test`);
            await form.getByRole('button', { name: /Send request/ }).click();
            const ok = await visible(page.getByText(/Request sent/), 10000);
            const { rows: [o] } = await pool.query(`SELECT status, guest_count, event_date FROM orders WHERE seller_id=$1 AND product_type='catering' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'catering request stored (requested, guests, date)', ok ? `${o?.status} · ${o?.guest_count} guests · ${o?.event_date ? 'date set' : 'no date'}` : false);
            await page.screenshot({ path: path.join(OUT, `${site.key}-catering-1440.png`) });
          }
        }
        note(site.key, 'page errors', errors.length, errors.join(' | '));
      } else {
        const sw = await page.evaluate(() => document.documentElement.scrollWidth);
        note(site.key, 'no sideways scroll at 375 px', sw <= 375, `scrollWidth ${sw}`);
      }
      await page.screenshot({ path: path.join(OUT, `${site.key}-${width}.png`), fullPage: true });
      await ctx.close();
    }
  }
} catch (err) {
  note('run', 'run crashed', false, err?.stack || err);
} finally {
  await browser?.close().catch(() => {});
  for (const id of process.env.FOOD_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
