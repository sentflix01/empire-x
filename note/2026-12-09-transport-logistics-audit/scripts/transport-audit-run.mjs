/**
 * Transport & Logistics audit run (note/2026-12-09-transport-logistics-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter and Premium samples
 *      and records generic content and which sections they include.
 *   B. From-scratch path: publishes eight sites, at least one per subcategory
 *      (taxi, courier, movers, car rental, vehicle import, car wash, tyre shop,
 *      roadside help), with the sections real sites use and that the Studio
 *      already offers; visits each as a signed-out guest at 1440 and 375 px.
 *   C. Journeys: books an airport transfer and a car wash, asks a courier and
 *      a mover for a quote, rents a car by the day, opens a vehicle listing and
 *      a tyre, looks for parcel tracking and click-to-call, and checks the
 *      wording warnings.
 * TRANSPORT_AFTER=1 runs the after-run of this batch: the same sites use the
 * new builder-A pieces (trip details, quote fields, a tracking-number box and
 * /track page, rental options, "Vehicles for sale" with enquiries, the tyre
 * size filter, hero and service Call buttons) and the journeys use them.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   TRANSPORT_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-09-transport-logistics-audit/scripts/transport-audit-run.mjs <out-dir>
 * TRANSPORT_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-09-transport-logistics-audit/evidence/run');
const AFTER = !!process.env.TRANSPORT_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Transport & Logistics';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`trn-${label}-${tag}@example.test`, hash, `TRN ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `TRN ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'service',$5,$3,$4,'public','+251911000700','office@example.test','Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type, CAT]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','TRN Audit','0911000700')`, [b.id]);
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

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const rules = (from = '06:00', to = '22:00') => week.map((_, i) => ({ weekday: (i + 1) % 7, from, to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100070${n}`, email: 'office@example.test', whatsapp: `+25191100070${n}`, location: 'Addis Ababa' });
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

/** One or two types per subcategory, with the sections real sites use that the Studio already offers (research). */
const SITES = [
  { key: 'taxi', type: 'Airport Shuttle', sub: 'passenger-transport', book: { name: 'Airport transfer', duration_minutes: 60, price: 1200 },
    sections: () => [
      { type: 'hero', title: 'Bole Airport Shuttle', subtitle: 'Airport pick-ups and drops, day and night', cta: 'Book a transfer', heroBg: '#1e3a8a', heroBg2: '#3b82f6' },
      { type: 'services', servTitle: 'Rides and fares', services: [
        { name: 'Airport transfer', desc: 'Bole airport to anywhere in Addis', price: '1,200 ETB' },
        { name: 'City ride', desc: 'Within Addis Ababa', price: 'From 150 ETB' }] },
      { type: 'booking', bookingTitle: 'Book an airport transfer', bookingDesc: 'Tell us your flight and we wait for you.', bookingBtn: 'Book a transfer' },
      { type: 'features', featTitle: 'Why ride with us', features: [{ title: 'Licensed drivers', desc: 'Insured cars' }] },
      contact(1)] },
  { key: 'courier', type: 'Courier Service', sub: 'cargo-delivery',
    sections: () => [
      { type: 'hero', title: 'Fetan Courier', subtitle: 'Same-day delivery in Addis and parcels to the regions', cta: 'Get a quote', heroBg: '#b45309', heroBg2: '#f59e0b' },
      { type: 'services', servTitle: 'Delivery options', services: [
        { name: 'Same-day in Addis', desc: 'Documents and small parcels up to 5 kg', price: 'From 150 ETB' },
        { name: 'Parcel to the regions', desc: 'Bus and truck partners to every region', price: 'Get Quote' }] },
      { type: 'pricing', pricingTitle: 'Business plans', plans: [{ name: 'Monthly shop plan', price: '4,500 ETB', period: '/month', features: 'Up to 60 deliveries, Pick-up from your shop' }] },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Can I track my parcel?', answer: 'Call us with your receipt number.' }] },
      ...(AFTER ? [{ type: 'parcel_tracking', trackTitle: 'Track your parcel', trackDesc: 'Type the number on your receipt.' }] : []),
      contact(2)] },
  { key: 'movers', type: 'Moving Service', sub: 'cargo-delivery',
    sections: () => [
      { type: 'hero', title: 'Selam Movers', subtitle: 'House and office moves in Addis and between cities', cta: 'Get a moving quote', heroBg: '#065f46', heroBg2: '#10b981' },
      { type: 'services', servTitle: 'Moves', services: [
        { name: 'House move', desc: 'Packing, truck and loading crew', price: 'Get Quote' },
        { name: 'Office move', desc: 'Weekend moves to keep you working', price: 'Get Quote' }] },
      { type: 'quote_request', quoteTitle: 'Get a moving quote', quoteDesc: 'Tell us what you move and when.', quoteServices: 'House move, Office move' },
      { type: 'gallery', galleryTitle: 'Our trucks', images: [] },
      contact(3)] },
  { key: 'rental', type: 'Car Rental', sub: 'passenger-transport', vehicle: { kind: 'vehicle', name: 'Toyota Corolla (self-drive)', price_per_night: 3500, max_guests: 5, units: 2,
    ...(AFTER ? { self_drive: true, driver_price_per_day: 1500, deposit_amount: 10000, licence_required: true } : {}) },
    sections: () => [
      { type: 'hero', title: 'Entoto Car Rental', subtitle: 'Self-drive and with-driver cars by the day', cta: 'Check dates', heroBg: '#7c2d12', heroBg2: '#ea580c' },
      { type: 'rentals', rentalsTitle: 'Our cars', rentalsDesc: 'Self-drive needs a valid licence.', rentalPolicy: 'Pick-up from 8 am. Fuel is extra.' },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Is there a deposit?', answer: 'Yes, 10,000 ETB, returned with the car.' }] },
      contact(4)] },
  { key: 'import', type: 'Vehicle Import', sub: 'vehicle-sales-leasing',
    sections: () => [
      { type: 'hero', title: 'Abay Auto Import', subtitle: 'Used and new cars, duty paid, ready in Addis', cta: 'See cars', heroBg: '#111827', heroBg2: '#4b5563' },
      AFTER
        ? { type: 'vehicles_for_sale', vehiclesTitle: 'Cars in stock', vehicles: [
          { name: 'Toyota Vitz 2016', year: '2016', mileage: '82,000 km', fuel: 'Petrol', gearbox: 'Automatic', duty: 'Duty paid', price: '1,950,000 ETB' },
          { name: 'Hyundai Kona EV 2021', year: '2021', mileage: '41,000 km', fuel: 'Electric', gearbox: 'Automatic', duty: 'Duty paid', price: '3,400,000 ETB' }] }
        : { type: 'items', itemsTitle: 'Cars in stock', items: [
          { name: 'Toyota Vitz 2016', desc: '1.0 petrol, automatic, 82,000 km, duty paid', price: '1,950,000 ETB' },
          { name: 'Hyundai Kona EV 2021', desc: 'Electric, 39 kWh, 41,000 km', price: '3,400,000 ETB' }] },
      contact(5)] },
  { key: 'carwash', type: 'Car Wash', sub: 'repair-parts', book: { name: 'Full wash', duration_minutes: 40, price: 400 },
    sections: () => [
      { type: 'hero', title: 'Sparkle Car Wash', subtitle: 'Hand wash and interior cleaning in Kazanchis', cta: 'Book a wash', heroBg: '#0e7490', heroBg2: '#22d3ee' },
      { type: 'pricing', pricingTitle: 'Wash prices', plans: [
        { name: 'Full wash (car)', price: '400 ETB', period: 'per wash', features: 'Outside, inside, vacuum' },
        { name: 'Full wash (SUV)', price: '550 ETB', period: 'per wash', features: 'Outside, inside, vacuum' }] },
      { type: 'booking', bookingTitle: 'Book a wash', bookingDesc: 'Skip the queue.', bookingBtn: 'Book a wash' },
      contact(6)] },
  { key: 'tyres', type: 'Tire Shop', sub: 'repair-parts',
    sections: () => [
      { type: 'hero', title: 'Merkato Tyres', subtitle: 'Tyres, fitting and balancing', cta: 'Find your size', heroBg: '#1f2937', heroBg2: '#6b7280' },
      { type: 'items', itemsTitle: 'Tyres', items: [
        { name: '195/65 R15 (Bridgestone)', desc: 'Car tyre, fitting included', price: '9,800 ETB' },
        { name: '265/65 R17 (Michelin)', desc: 'SUV tyre, fitting included', price: '18,500 ETB' }] },
      contact(7)] },
  { key: 'roadside', type: 'Roadside Help', sub: 'driver-road-services',
    sections: () => [
      { type: 'hero', title: 'Addis Roadside 24/7', subtitle: 'Towing, battery start and flat tyres', cta: 'Call now', heroBg: '#991b1b', heroBg2: '#ef4444', ...(AFTER ? { heroCall: true, heroWhatsApp: true } : {}) },
      { type: 'services', servTitle: 'Help on the road', services: [
        { name: 'Towing in Addis', desc: 'Flatbed truck', price: 'From 2,500 ETB' },
        { name: 'Battery jump start', desc: 'We come to you', price: '800 ETB' }] },
      contact(8)] },
];
const RISKY = ['Guaranteed delivery in one hour.', '100% safe rides.', 'Duty-free cars for everyone.', 'Cheapest tyres in Ethiopia.'];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.TRANSPORT_CHROMIUM ? { executablePath: process.env.TRANSPORT_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Taxi ${tag}`, 'Taxi Service', 'passenger-transport');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Taxi Service', 'Courier Service', 'Car Rental', 'Car Wash']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Standard Service / Express Service / Business Contract"', /Standard Service/.test(body) && /Express Service/.test(body));
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows invented "500+ customers served" or similar', /500\+|\d+\+ (customers|clients|deliveries|rides)/i.test(body));
        note(k, 'hero button', (body.match(/Request Delivery|Book a ride|Book now|Get a (quote|price)|See our cars|Check dates|Book a wash|Contact us|Get Started/i) || ['?'])[0]);
        note(k, 'prices say what they are for (per km, trip, day, kg or wash)', /per (km|trip|day|kg|wash|ride)|\/ ?(day|km|trip|kg)/i.test(body));
        note(k, 'includes a booking, quote or rental action', /Book a|Check dates|Get Quote|Request a quote|Get a quote/i.test(body));
        note(k, 'includes licences or insurance', /Licen[cs]e|Insurance|Insured/i.test(body));
        note(k, 'includes vehicles or fleet', /Our cars|Fleet|Vehicles|Trucks/i.test(body));
        if (sample === 'starter') await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
      }
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (site.book) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, site.book);
      note(site.key, `owner adds "${site.book.name}" (${site.book.duration_minutes} min, ${site.book.price} ETB)`, svc.status);
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules() });
      note(site.key, 'owner sets booking hours', hours.status);
    }
    if (site.vehicle) {
      const v = await api(owner, 'POST', `/api/businesses/${bizId}/rooms`, site.vehicle);
      note(site.key, 'owner adds a car rented by the day', v.status, v.body.error || '');
      note(site.key, 'owner can record self-drive or with driver, deposit and licence rules on the car',
        AFTER ? v.body.room?.driver_price_per_day === 1500 && v.body.room?.deposit_amount === 10000 && v.body.room?.licence_required === true : false,
        AFTER ? JSON.stringify({ driver: v.body.room?.driver_price_per_day, deposit: v.body.room?.deposit_amount, licence: v.body.room?.licence_required }) : 'the vehicle form has name, price per day, seats and units only');
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    if (site.key === 'courier') {
      for (const r of RISKY) {
        const one = await api(owner, 'POST', `/api/businesses/${bizId}/publish-check`, { sections: [...sections.slice(0, 1), { type: 'about', aboutText: r }] });
        const found = (one.body.phrases || []).map((p) => `${p.phrase} (${p.topic})`);
        note(site.key, `wording warning for "${r}"`, found.length > 0, found.join(' | '));
      }
    }
    const chk = await api(owner, 'POST', `/api/businesses/${bizId}/publish-check`, { sections });
    note(site.key, 'publish topics', (chk.body.topics || []).map((t) => t.id ?? t).join(', '));
    const created = await api(owner, 'POST', '/api/showrooms', { title, category: CAT, business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
    note(site.key, 'site publishes from builder sections', created.status === 201, `${created.status} ${created.body.error || ''}`);
    if (created.status !== 201) continue;

    for (const width of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(`${WEB}/showroom/${created.body.slug}`, { waitUntil: 'networkidle' });
      const guestBtn = page.getByText('Continue as guest');
      if (await visible(guestBtn, 3000)) await guestBtn.click();
      await page.waitForTimeout(1500);
      if (width === 1440) {
        note(site.key, 'page loads', res?.status());
        const ld = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => e.textContent));
        const nodes = ld.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean).flatMap((j) => j['@graph'] ?? [j]);
        const biz = nodes.find((j) => j.name && !['Product', 'Offer', 'Vehicle', 'Car'].includes(j['@type'])) || {};
        note(site.key, 'search data type', biz['@type'] || 'none');
        const buttons = (await page.getByRole('button').allTextContents()).map((s) => s.trim()).filter(Boolean);
        note(site.key, 'buttons on the page', [...new Set(buttons)].slice(0, 16).join(' · '));
        const body = (await page.locator('body').innerText()) || '';
        const html = await page.content();
        note(site.key, 'click-to-call link (tel:)', /href="tel:/.test(html));
        note(site.key, 'WhatsApp link', /wa\.me|api\.whatsapp\.com/.test(html));

        // Bookings: an airport transfer or a car wash.
        if (site.book) {
          const btn = page.getByRole('button', { name: new RegExp(sections.find((s) => s.type === 'booking').bookingBtn) }).last();
          if (await btn.count()) {
            await btn.click(); await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            for (let d = 0; d < 6 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click().catch(() => {}); await page.waitForTimeout(800);
            }
            const slots = await dlg.locator('[data-testid="slot-list"] button:not([disabled])').allTextContents();
            note(site.key, `${site.book.name}: times offered in a day`, slots.length);
            if (slots.length) {
              await dlg.locator('[data-testid="slot-list"] button:not([disabled])').first().click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              await page.waitForTimeout(500);
              const txt = (await dlg.textContent()) || '';
              if (site.key === 'taxi') {
                note(site.key, 'transfer asks for pick-up and drop-off', /Pick-?up/i.test(txt) && /Drop-?off|Destination|Where to/i.test(txt));
                note(site.key, 'transfer asks for the flight number', /Flight/i.test(txt));
                note(site.key, 'transfer asks for passengers and luggage', /Passengers?/i.test(txt) && /Luggage|Bags/i.test(txt));
              } else {
                note(site.key, 'wash asks for the vehicle (type, model or plate)', /Vehicle|Car type|Plate|Model/i.test(txt));
              }
              await page.screenshot({ path: path.join(OUT, `${site.key}-booking-1440.png`) });
              if (AFTER && site.key === 'taxi') {
                await dlg.getByLabel('Pick-up place', { exact: true }).fill('Bole airport, terminal 2').catch(() => {});
                await dlg.getByLabel('Drop-off place', { exact: true }).fill('Kazanchis, near the UNECA gate').catch(() => {});
                await dlg.getByLabel('Flight number (optional)', { exact: true }).fill('ET 302').catch(() => {});
              }
              if (AFTER && site.key === 'carwash') {
                await dlg.getByLabel('Vehicle type', { exact: true }).selectOption({ index: 1 }).catch(() => {});
                await dlg.getByLabel('Plate', { exact: true }).fill('AA 3-B12345').catch(() => {});
              }
              await dlg.getByLabel('Name', { exact: true }).fill('Guest Rider').catch(() => {});
              await dlg.getByLabel('Phone', { exact: true }).fill('+251911777888').catch(() => {});
              await dlg.getByLabel('Email', { exact: true }).fill(`ride-${site.key}-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price, notes, transport_details FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, `${site.book.name}: booking stored`, o ? `${o.status} · ${o.total_price}` : 'none');
              if (AFTER) note(site.key, `${site.book.name}: trip or vehicle details stored for the owner`, !!o?.transport_details, JSON.stringify(o?.transport_details ?? null));
            }
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          } else note(site.key, `${site.book.name}: booking button found`, false);
        }

        // "Get Quote": a courier parcel or a move.
        if (site.key === 'courier' || site.key === 'movers') {
          const quote = site.key === 'movers' && (await page.getByTestId('quote-request-form').count())
            ? null : page.getByRole('button', { name: 'Get Quote' }).first();
          if (quote && await quote.count()) { await quote.click(); await page.waitForTimeout(1200); }
          const scope = (await page.getByRole('dialog').count()) ? page.getByRole('dialog').first() : page.getByTestId('quote-request-form').first();
          const txt = (await scope.textContent()) || '';
          note(site.key, 'quote form opens for a guest', /What do you need|Tell us a little more/.test(txt));
          note(site.key, 'quote asks where from and where to', /\bFrom\b.*\bTo\b|Pick-?up (address|location)|Delivery address|Moving from|Collect from.*Deliver to/i.test(txt));
          if (site.key === 'courier') {
            note(site.key, 'quote asks for weight or size', /Weight|kg|Size|Dimensions/i.test(txt.replace(/up to 5 kg/, '')));
            note(site.key, 'a parcel can be tracked by number', /Track (your|a) parcel|Tracking number/i.test(body));
          } else {
            note(site.key, 'quote asks for home size or what is moved', /Bedrooms?|Home size|Rooms|Items to move/i.test(txt));
            note(site.key, 'quote asks for floors or a lift', /Floor|Lift|Elevator/i.test(txt));
            note(site.key, 'quote asks for the move date', /Moving date|Move date|Needed by/i.test(txt));
          }
          await page.screenshot({ path: path.join(OUT, `${site.key}-quote-1440.png`) });
          const fill = async (label, value) => scope.getByLabel(label, { exact: true }).fill(value, { timeout: 2000 }).catch(() => {});
          await scope.getByLabel('What do you need?', { exact: true }).selectOption({ index: 1 }, { timeout: 2000 }).catch(() => {});
          if (AFTER) {
            await fill(site.key === 'movers' ? 'Moving from' : 'Collect from', 'Bole, near Edna Mall');
            await fill(site.key === 'movers' ? 'Moving to' : 'Deliver to', site.key === 'movers' ? 'CMC, Summit' : 'Hawassa');
            if (site.key === 'courier') await fill('Weight in kg (optional)', '12');
            else await scope.getByLabel('What are you moving?', { exact: true }).selectOption({ index: 1 }, { timeout: 2000 }).catch(() => {});
          }
          await fill('Tell us a little more', site.key === 'courier' ? 'Two boxes, about 12 kg, from Bole to Hawassa.' : 'Two-bedroom flat, 3rd floor, Bole to CMC.');
          await fill('Name', 'Guest Sender');
          await fill('Phone', '+251911777889');
          await fill('Email', `quote-${site.key}-${tag}@example.test`);
          await scope.getByRole('button', { name: 'Send request' }).click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [q] } = await pool.query(`SELECT status, product_type, product_title, notes, transport_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'quote request stored', q ? `${q.product_type} · ${q.status} · ${q.product_title}` : 'none');
          if (AFTER) note(site.key, 'quote keeps from, to and the load for the owner', /Edna Mall/.test(JSON.stringify(q?.transport_details ?? null)), JSON.stringify(q?.transport_details ?? null));
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        }

        if (AFTER && site.key === 'courier') {
          const d = await api(owner, 'POST', `/api/businesses/${bizId}/deliveries`, { label: 'Two boxes to Hawassa' });
          note(site.key, 'owner creates a tracking number', d.status, d.body.delivery?.ref || d.body.error || '');
          if (d.status === 201) {
            const moved = await api(owner, 'PUT', `/api/businesses/${bizId}/deliveries/${d.body.delivery.id}`, { status: 'on_the_way' });
            note(site.key, 'owner moves it to "On the way"', moved.status);
            const box = page.getByTestId('parcel-tracking-section');
            note(site.key, 'site shows a "Track your parcel" box', await box.count() > 0);
            await box.getByLabel('Tracking number').fill(d.body.delivery.ref.toLowerCase()).catch(() => {});
            await box.getByRole('button', { name: 'Track' }).click().catch(() => {});
            await page.waitForURL(/\/track\//, { timeout: 15000 }).catch(() => {});
            const status = (await page.getByTestId('tracking-status').textContent({ timeout: 15000 }).catch(() => '')) || 'none';
            note(site.key, 'guest sees the delivery status on /track', status);
            const trackText = (await page.locator('body').innerText()) || '';
            note(site.key, "tracking page hides the owner's private note", !/Two boxes to Hawassa/.test(trackText));
            await page.screenshot({ path: path.join(OUT, 'courier-track-1440.png') });
            await page.goto(`${WEB}/showroom/${created.body.slug}`, { waitUntil: 'networkidle' });
          }
        }

        // Car rental by the day.
        if (site.key === 'rental') {
          note(site.key, 'car cards shown', await page.getByTestId('vehicle-card').count());
          const btn = page.getByRole('button', { name: 'Check dates' }).first();
          if (await btn.count()) {
            await btn.click();
            const dlg = page.getByRole('dialog').first();
            await dlg.locator('#booking-in').fill(ymd(6));
            await dlg.locator('#booking-out').fill(ymd(9));
            await page.waitForTimeout(1500);
            const txt = (await dlg.textContent()) || '';
            note(site.key, 'price for the rental before booking', (await dlg.getByTestId('booking-summary').textContent().catch(() => '')) || 'none');
            note(site.key, 'labels say pick-up and return (not check-in and check-out)', /Pick-?up/i.test(txt) && /Return/i.test(txt), txt.match(/Check-in|Check-out|Pick-up|Return/gi)?.join(', ') || '');
            note(site.key, 'asks self-drive or with a driver', /I drive myself|With (a )?driver/i.test(txt.replace(/Toyota Corolla \(self-drive\)/, '')));
            note(site.key, "asks for the driver's licence", /Driving licen[cs]e|Licen[cs]e number/i.test(txt));
            note(site.key, 'shows the deposit', /Deposit/i.test(txt));
            await dlg.locator('#booking-name').fill('Guest Driver');
            await dlg.locator('#booking-phone').fill('+251911777444');
            await dlg.locator('#booking-email').fill(`car-${tag}@example.test`);
            if (AFTER) await dlg.getByTestId('rental-licence').locator('input').check().catch(() => {});
            await page.screenshot({ path: path.join(OUT, 'rental-book-1440.png') });
            await dlg.getByRole('button', { name: /Send booking request/ }).click();
            await page.waitForTimeout(2500);
            const { rows: [o] } = await pool.query(`SELECT status, total_price, nights, product_type, transport_details FROM orders WHERE seller_id=$1 AND room_type_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'rental request stored', o ? `${o.product_type} · ${o.status} · ${o.nights} days · ${o.total_price} ETB` : 'none');
            if (AFTER) note(site.key, 'rental keeps the driver choice and the licence tick (no number)', o?.transport_details?.with_driver === false && o?.transport_details?.licence_confirmed === true, JSON.stringify(o?.transport_details ?? null));
            await page.keyboard.press('Escape');
          } else note(site.key, 'rental booking button found', false);
        }

        // A vehicle listing: what it shows and what its button does.
        if (site.key === 'import' && AFTER) {
          const facts = (await page.getByTestId('vehicle-facts').first().textContent().catch(() => '')) || '';
          note(site.key, 'listing has fields for year, mileage, fuel and duty', /2016/.test(facts) && /km/.test(facts) && /Petrol/.test(facts) && /Duty/.test(facts), facts);
          const view = page.getByTestId('vehicle-viewing').first();
          note(site.key, 'button on a car', ((await view.textContent().catch(() => '')) || 'none').trim());
          await view.click(); await page.waitForTimeout(800);
          const dlg = page.getByRole('dialog').first();
          const txt = (await dlg.textContent().catch(() => '')) || '';
          note(site.key, 'a car opens a shop order (quantity, delivery)', /Quantity|Delivery|Request to order|Place order/i.test(txt), txt.replace(/\s+/g, ' ').slice(0, 160));
          note(site.key, 'a visitor can ask for a test drive or viewing', /Preferred day/.test(txt));
          await dlg.getByLabel('Name', { exact: true }).fill('Guest Buyer').catch(() => {});
          await dlg.getByLabel('Phone', { exact: true }).fill('+251911777555').catch(() => {});
          await dlg.getByLabel('Email', { exact: true }).fill(`car-buyer-${tag}@example.test`).catch(() => {});
          await page.screenshot({ path: path.join(OUT, 'import-car-1440.png') });
          await dlg.getByRole('button', { name: 'Ask for a viewing' }).click().catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [e] } = await pool.query(`SELECT product_type, status, product_title, total_price, event_date FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'viewing stored as an enquiry, not a shop order', e?.product_type === 'enquiry', e ? `${e.product_type} · ${e.status} · ${e.product_title} · ${e.total_price}` : 'none');
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        }
        if (site.key === 'import' && !AFTER) {
          note(site.key, 'listing has fields for year, mileage, fuel and duty', false, 'cars are typed into a product card: name, description, price');
          const card = page.getByText('Toyota Vitz 2016', { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
          const label = ((await card.getByRole('button').last().textContent().catch(() => '')) || '').trim();
          note(site.key, 'button on a car', label || 'none');
          if (label) {
            await card.getByRole('button').last().click(); await page.waitForTimeout(1200);
            const dlg = page.getByRole('dialog').first();
            const txt = (await dlg.textContent().catch(() => '')) || '';
            note(site.key, 'a car opens a shop order (quantity, delivery)', /Quantity|Delivery|Request to order|Place order/i.test(txt), txt.replace(/\s+/g, ' ').slice(0, 160));
            note(site.key, 'a visitor can ask for a test drive or viewing', /Test drive|Viewing|Visit/i.test(txt));
            await page.screenshot({ path: path.join(OUT, 'import-car-1440.png') });
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
        }

        if (site.key === 'tyres') {
          note(site.key, 'tyres can be searched or filtered by size', (await page.getByRole('searchbox').count()) + (await page.getByLabel(/size/i).count()) > 0);
          if (AFTER) {
            await page.getByTestId('tyre-size-filter').selectOption('265/65 R17').catch(() => {});
            const shown = await page.getByText('195/65 R15 (Bridgestone)').count();
            note(site.key, 'choosing 265/65 R17 hides the other size', shown === 0);
          }
          const label = ((await page.getByRole('button', { name: /Buy Now|Request/ }).first().textContent().catch(() => '')) || '').trim();
          note(site.key, 'button on a tyre', label || 'none');
          note(site.key, 'fitting can be booked with the tyres', /Book (a )?fitting/i.test(body));
        }

        if (site.key === 'roadside') {
          // After: the owner's own "Call now" words stay a scroll link; the hero's Call now button (heroCall) dials.
          const cta = AFTER ? page.getByTestId('hero-contact').getByRole('link', { name: 'Call now' }).first()
            : page.getByRole('link', { name: 'Call now' }).or(page.getByRole('button', { name: 'Call now' })).first();
          note(site.key, 'hero "Call now" dials the phone', ((await cta.getAttribute('href').catch(() => '')) || '').startsWith('tel:'), (await cta.getAttribute('href').catch(() => '')) || 'not a link');
          note(site.key, 'a visitor can send their location', /Share (my|your) location|Send (my|your) location/i.test(body));
          if (AFTER) note(site.key, 'towing service says Call (tel: link)', ((await page.getByTestId('service-call').first().getAttribute('href').catch(() => '')) || '').startsWith('tel:'));
          const req = page.getByRole('button', { name: 'Request' }).first();
          if (await req.count()) {
            await req.click(); await page.waitForTimeout(1200);
            const txt = (await page.getByRole('dialog').first().textContent().catch(() => '')) || '';
            note(site.key, 'what "Request" on a towing service opens', txt.replace(/\s+/g, ' ').slice(0, 160));
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
        }

        if (site.key === 'courier' || site.key === 'carwash') {
          const sec = page.locator('div', { has: page.getByRole('heading', { name: /Business plans|Wash prices/ }) }).last();
          note(site.key, 'package button label', [...new Set((await sec.getByRole('button').allTextContents()).map((x) => x.trim()))].join(' · ') || 'none');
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
  for (const id of process.env.TRANSPORT_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
