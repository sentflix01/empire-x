/**
 * Hospitality & Tourism audit run (note/2026-12-04-hospitality-tourism-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter sample and records
 *      generic content and whether rooms, booking or a gallery are included.
 *   B. From-scratch path: publishes five sites (hotel, multi-day tour
 *      operator, coffee day tour, wedding venue, tourist car rental) in the
 *      section order real sites use; visits them as a signed-out guest at
 *      1440 and 375 px.
 *   C. Booking: books two nights at the hotel, a day tour for 3 people, and
 *      records what the multi-day tour, the venue and the car rental offer.
 * With HOSP_AFTER=1 the run also uses the batch's new features.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   HOSP_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-04-hospitality-tourism-audit/scripts/hosp-audit-run.mjs <out-dir>
 * HOSP_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-04-hospitality-tourism-audit/evidence/run');
const AFTER = !!process.env.HOSP_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Hospitality & Tourism';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`ht-${label}-${tag}@example.test`, hash, `HT ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `HT ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'service',$5,$3,$4,'public','+251911000500','stay@example.test','Gondar') RETURNING id`,
    [ownerId, name, sub, type, CAT]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','HT Audit','0911000500')`, [b.id]);
  return b.id;
}
const token = (id) => jwt.sign({ sub: id, type: 'access', demo: false }, process.env.JWT_SECRET, { expiresIn: '30m', jwtid: crypto.randomUUID() });
async function api(user, method, url, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${token(user.id)}`;
  const res = await fetch(`${API}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const out = { status: res.status, body: await res.json().catch(() => ({})) };
  // "Before you publish": confirm the site's topics like an owner in Studio, then publish the kept draft.
  if (out.status === 409 && out.body.error === 'acknowledgement_required' && out.body.missing?.length) {
    const ack = await api(user, 'POST', `/api/businesses/${out.body.businessId}/acknowledgements`, { topics: out.body.missing });
    if (ack.status !== 201) return out;
    const again = await api(user, 'PUT', `/api/showrooms/${out.body.draftId}`, body);
    return method === 'POST' && again.status === 200 ? { ...again, status: 201 } : again;
  }
  return out;
}

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: true, from: '07:00', to: '19:00' }));
const rules = () => week.map((d, i) => ({ weekday: (i + 1) % 7, from: d.from, to: d.to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100050${n}`, email: 'stay@example.test', whatsapp: `+25191100050${n}`, location: 'Gondar' });
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

/** One type per subcategory, in the section order real sites use (research §3). */
const SITES = [
  { key: 'hotel', type: 'Hotel & Guesthouse', sub: 'stays-venues', rooms: true,
    sections: () => [
      { type: 'hero', title: 'Fasil View Guesthouse', subtitle: 'Rooms with a view of the castles', cta: 'Book a room', heroBg: '#1e3a8a', heroBg2: '#0f766e' },
      { type: 'rooms', roomsTitle: 'Our rooms', roomsDesc: 'Breakfast included. Check-in from 2 pm.' },
      { type: 'faq', faqTitle: 'Before you stay', faqs: [{ question: 'When is check-in?', answer: 'From 2 pm; check-out by 11 am.' }] },
      contact(1)] },
  { key: 'tour', type: 'Tour Operator', sub: 'guided-cultural-tours', multiDay: true,
    sections: () => [
      { type: 'hero', title: 'Simien Trails', subtitle: 'Treks in the Simien Mountains', cta: 'See our tours', heroBg: '#14532d', heroBg2: '#65a30d' },
      { type: 'services', servTitle: 'Tours', services: [
        { name: '4-day Simien trek', desc: 'Camps, scout, cook and mules', price: '18,000 ETB per person' },
        { name: 'Lalibela day trip', desc: 'Churches with a licensed guide', price: '3,500 ETB per person' }] },
      { type: 'booking', bookingTitle: 'Book a tour', bookingDesc: 'Choose a date and how many people.', bookingBtn: 'Book a tour' },
      contact(2)] },
  { key: 'daytour', type: 'Coffee Tour', sub: 'guided-cultural-tours', dayTour: true,
    sections: () => [
      { type: 'hero', title: 'Buna Origins', subtitle: 'A morning on a coffee farm', cta: 'Book a tour', heroBg: '#422006', heroBg2: '#92400e' },
      { type: 'services', servTitle: 'Tours', services: [{ name: 'Coffee farm morning', desc: '3 hours, ceremony included', price: '1,500 ETB' }] },
      { type: 'booking', bookingTitle: 'Book a tour', bookingDesc: 'Choose a date and how many people.', bookingBtn: 'Book a tour' },
      contact(3)] },
  { key: 'venue', type: 'Wedding Venue', sub: 'stays-venues',
    sections: () => [
      { type: 'hero', title: 'Entoto Gardens', subtitle: 'Weddings for up to 400 guests', cta: 'Ask for a date', heroBg: '#831843', heroBg2: '#db2777' },
      { type: 'services', servTitle: 'Packages', services: [{ name: 'Garden and hall', desc: 'Up to 400 guests', price: 'Get Quote' }, { name: 'Engagement party', desc: 'Up to 80 guests', price: 'From 45,000 ETB' }] },
      contact(4)] },
  { key: 'carrental', type: 'Tourist Car Rental', sub: 'travel-services',
    sections: () => [
      { type: 'hero', title: 'Highland 4x4', subtitle: 'Cars with driver for the northern circuit', cta: 'Rent a car', heroBg: '#334155', heroBg2: '#0f172a' },
      { type: 'services', servTitle: 'Cars', services: [{ name: 'Land Cruiser with driver', desc: 'Fuel extra', price: '6,500 ETB per day' }, { name: 'Minibus with driver', desc: 'Up to 11 people', price: '8,000 ETB per day' }] },
      contact(5)] },
];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.HOSP_CHROMIUM ? { executablePath: process.env.HOSP_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Hotel ${tag}`, 'Hotel & Guesthouse', 'stays-venues');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Hotel & Guesthouse', 'Tour Operator', 'Wedding Venue', 'Tourist Car Rental']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows invented "500+ customers served"', /500\+/.test(body));
        note(k, 'includes rooms', /No rooms yet|Our rooms|Rooms & booking/.test(body));
        note(k, 'includes a booking section', /Book an Appointment|Book a time|Book a tour|Book now/i.test(body));
        note(k, 'includes a gallery', /Gallery|Photos/.test(body));
        if (sample === 'starter') await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
      }
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (site.rooms) {
      for (const [name, price, guests, units] of [['Double room', 2400, 2, 4], ['Family room', 3800, 4, 2]]) {
        const r = await api(owner, 'POST', `/api/businesses/${bizId}/rooms`, { name, price_per_night: price, max_guests: guests, units });
        note(site.key, `owner adds room type "${name}"`, r.status);
      }
    }
    let serviceId = null;
    if (site.dayTour) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name: 'Coffee farm morning', duration_minutes: 180, capacity: 12, price: 1500 });
      note(site.key, 'owner adds a day tour (3 h, 12 places, 1,500 ETB)', svc.status, JSON.stringify(svc.body).slice(0, 160));
      serviceId = svc.body?.service?.id ?? svc.body?.id ?? null;
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules() });
      note(site.key, 'owner sets tour hours', hours.status);
    }
    if (site.multiDay) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name: '4-day Simien trek', duration_minutes: 4 * 24 * 60, capacity: 12, price: 18000 });
      note(site.key, 'owner can add a 4-day tour as a bookable service', svc.status === 201, `${svc.status} ${JSON.stringify(svc.body).slice(0, 160)}`);
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    const created = await api(owner, 'POST', '/api/showrooms', { title, category: CAT, business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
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
        const buttons = (await page.getByRole('button').allTextContents()).map((s) => s.trim()).filter(Boolean);
        note(site.key, 'buttons on the page', [...new Set(buttons)].slice(0, 14).join(' · '));

        if (site.rooms) {
          note(site.key, 'room cards shown', await page.getByTestId('room-card').count());
          const check = page.getByRole('button', { name: /Check availability/ }).first();
          if (await check.count()) {
            await check.click();
            const dlg = page.getByRole('dialog').first();
            await dlg.locator('#booking-in').fill(ymd(3)).catch(() => {});
            await dlg.locator('#booking-out').fill(ymd(5)).catch(() => {});
            await page.waitForTimeout(1500);
            note(site.key, 'price for the stay shown before booking', (await dlg.getByTestId('booking-summary').textContent().catch(() => '')) || 'none');
            await dlg.getByLabel(/Full name/).fill('Guest Traveller').catch(() => {});
            await dlg.getByLabel(/^Phone/).fill('+251911555666').catch(() => {});
            await dlg.getByLabel(/^Email/).fill(`traveller-${tag}@example.test`).catch(() => {});
            const txt = (await dlg.textContent()) || '';
            note(site.key, 'guest must sign in to book a room', /sign in to (continue|send|book)/i.test(txt));
            note(site.key, 'cancellation or deposit rule shown before booking', /cancel|deposit|refund/i.test(txt));
            await page.screenshot({ path: path.join(OUT, `${site.key}-book-1440.png`) });
            await dlg.getByRole('button', { name: /Send booking request/ }).click().catch(() => {});
            await page.waitForTimeout(2500);
            const { rows: [o] } = await pool.query(`SELECT status, total_price, nights, guests, payment_expires_at FROM orders WHERE seller_id=$1 AND room_type_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'guest room request stored', o ? `${o.status} · ${o.nights} nights · ${o.total_price} ETB` : 'none');
            await page.keyboard.press('Escape');
          }
        }
        if (site.dayTour || site.multiDay) {
          const btn = page.getByRole('button', { name: /Book a tour/ }).first();
          const link = page.getByTestId('booking-contact');
          note(site.key, 'booking button opens booking (not contact)', (await btn.count()) > 0 && !(await link.count()));
          if (await btn.count()) {
            await btn.click();
            await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            const party = dlg.getByTestId('party-size');
            note(site.key, 'number of people asked', (await party.count()) > 0);
            if (await party.count()) await party.selectOption('3').catch(() => {});
            for (let d = 0; d < 5 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click().catch(() => {}); await page.waitForTimeout(800);
            }
            const slots = await dlg.locator('[data-testid="slot-list"] button:not([disabled])').allTextContents();
            note(site.key, 'start times offered in a day', slots.length, slots.slice(0, 8).join(', '));
            await page.screenshot({ path: path.join(OUT, `${site.key}-book-1440.png`) });
            if (slots.length) {
              await dlg.locator('[data-testid="slot-list"] button:not([disabled])').first().click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              await dlg.getByLabel('Name').fill('Guest Traveller').catch(() => {});
              await dlg.getByLabel('Phone').fill('+251911555777').catch(() => {});
              await dlg.getByLabel('Email').fill(`tour-${tag}@example.test`).catch(() => {});
              note(site.key, 'price for the group shown', ((await dlg.textContent()) || '').match(/([\d,]+(\.\d+)?)\s*ETB/)?.[0] ?? 'none');
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price, party_size FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, 'tour booking stored', o ? `${o.status} · ${o.party_size} people · ${o.total_price} ETB` : 'none');
            }
            await page.keyboard.press('Escape');
          }
        }
        if (site.key === 'venue' || site.key === 'carrental' || site.key === 'tour') {
          const body = (await page.locator('body').innerText()) || '';
          note(site.key, 'a date (or date range) can be asked for', /Event date|Pick-up date|Start date|Departure/i.test(body));
          const req = page.getByRole('button', { name: /^(Request|Buy Now|Get Quote)$/ }).first();
          if (await req.count()) {
            await req.click(); await page.waitForTimeout(1500);
            const dlg = (await page.getByRole('dialog').count()) ? page.getByRole('dialog').first() : page.locator('body');
            const txt = (await dlg.textContent()) || '';
            note(site.key, 'what a service card opens', txt.replace(/\s+/g, ' ').slice(0, 160));
            note(site.key, 'request asks for dates', /date|check-in|from .* to/i.test(txt) && /input|type="date"/.test(await dlg.innerHTML().catch(() => '')));
            await page.screenshot({ path: path.join(OUT, `${site.key}-request-1440.png`) });
            await page.keyboard.press('Escape');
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
  for (const id of process.env.HOSP_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
