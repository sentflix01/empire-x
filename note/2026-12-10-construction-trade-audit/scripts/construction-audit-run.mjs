/**
 * Construction & Trade audit run (note/2026-12-10-construction-trade-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter and Premium samples
 *      and records generic content and which sections they include.
 *   B. From-scratch path: publishes nine sites, at least one per subcategory
 *      (builder, developer, architect, plumber, tile shop, solar, heavy
 *      equipment hire, cleaning, security), with the sections real sites use
 *      and that the Studio already offers; visits each as a signed-out guest
 *      at 1440 and 375 px.
 *   C. Journeys: asks a builder, a solar company and a security company for a
 *      quote, books a design consultation, a plumber's home visit and a
 *      weekly home cleaning, hires an excavator by the day, opens an
 *      apartment and a tile listing, and checks the wording warnings.
 * CONSTRUCTION_AFTER=1 runs the after-run of the batch that followed (owner
 * decisions 10 Dec 2026): the same sites, built with the options an owner now
 * has (licence grade and valid until, project facts, Properties, a hero Call,
 * areas served, tiles per box, a machine with an operator, a minimum hire and
 * delivery), and the journeys fill the new fields.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   CONSTRUCTION_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-10-construction-trade-audit/scripts/construction-audit-run.mjs <out-dir>
 * CONSTRUCTION_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-10-construction-trade-audit/evidence/run');
const AFTER = !!process.env.CONSTRUCTION_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Construction & Trade';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`con-${label}-${tag}@example.test`, hash, `CON ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `CON ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const legacy = type === 'Real Estate Developer' ? 'realestate' : 'service';
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,$6,$5,$3,$4,'public','+251911000800','office@example.test','Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type, CAT, legacy]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','CON Audit','0911000800')`, [b.id]);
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
const rules = (from = '07:00', to = '19:00') => week.map((_, i) => ({ weekday: (i + 1) % 7, from, to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100080${n}`, email: 'office@example.test', whatsapp: `+25191100080${n}`, location: 'Addis Ababa' });
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

/** One or two types per subcategory, with the sections real sites use that the Studio already offers (research). */
const SITES = [
  { key: 'builder', type: 'Construction Company', sub: 'builders-contractors', quote: 'House construction',
    sections: () => [
      { type: 'hero', title: 'Abay Builders', subtitle: 'Houses, G+2 buildings and renovations in Addis', cta: 'Get a free quote', heroBg: '#78350f', heroBg2: '#d97706' },
      { type: 'services', servTitle: 'What we build', services: [
        { name: 'House construction', desc: 'From foundation to finishing', price: 'From 18,000 ETB per m²' },
        { name: 'Renovation', desc: 'Kitchens, bathrooms, roofs', price: 'Get Quote' }] },
      { type: 'quote_request', quoteTitle: 'Get a free quote', quoteDesc: 'Tell us about your project.', quoteServices: 'House construction, Renovation, Finishing work' },
      { type: 'portfolio', portTitle: 'Our projects', portfolio: [
        { title: 'G+2 residence, CMC', desc: 'Full build, 2025', client: 'Private client' },
        { title: 'Shop renovation, Piassa', desc: 'Front and interior' }] },
      { type: 'certifications', certsTitle: 'Licences', certs: [{ name: 'Building contractor licence', issuer: 'Ministry of Urban and Infrastructure', year: '2024' }] },
      contact(1)] },
  { key: 'developer', type: 'Real Estate Developer', sub: 'builders-contractors',
    sections: () => [
      { type: 'hero', title: 'Sunrise Homes', subtitle: 'Apartments in Bole and Ayat', cta: 'See apartments', heroBg: '#1e3a8a', heroBg2: '#60a5fa' },
      { type: 'items', itemsTitle: 'Apartments for sale', items: [
        { name: '2-bedroom apartment, Ayat', desc: '96 m², ready in 2027', price: '6,500,000 ETB' },
        { name: '3-bedroom apartment, Bole', desc: '140 m², ready now', price: '12,800,000 ETB' }] },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Can I pay in instalments?', answer: 'Yes, 30% down and the rest during construction.' }] },
      contact(2)] },
  { key: 'architect', type: 'Architect & Interior', sub: 'design-inspection', book: { name: 'Design consultation', duration_minutes: 60, price: 1500 },
    sections: () => [
      { type: 'hero', title: 'Line & Light Studio', subtitle: 'Architecture and interior design', cta: 'Book a consultation', heroBg: '#334155', heroBg2: '#94a3b8' },
      { type: 'pricing', pricingTitle: 'Design fees', plans: [
        { name: 'House design', price: '350 ETB', period: 'per m²', features: 'Drawings for the permit, 3D views' },
        { name: 'Interior design', price: '250 ETB', period: 'per m²', features: 'Layout, materials, lighting' }] },
      { type: 'booking', bookingTitle: 'Book a consultation', bookingDesc: 'Meet us at the studio or on site.', bookingBtn: 'Book a consultation' },
      { type: 'portfolio', portTitle: 'Our work', portfolio: [{ title: 'Villa in Bole Bulbula', desc: 'Design and permit drawings' }] },
      contact(3)] },
  { key: 'plumber', type: 'Plumbing & Electrical', sub: 'specialist-trades', book: { name: 'Home visit', duration_minutes: 60, price: 500 },
    sections: () => [
      { type: 'hero', title: 'Fix-It Plumbing & Electric', subtitle: 'Leaks, blocked drains, wiring and power cuts', cta: 'Call now', heroBg: '#0c4a6e', heroBg2: '#0ea5e9' },
      { type: 'services', servTitle: 'What we fix', services: [
        { name: 'Emergency leak repair', desc: 'Day and night', price: 'From 800 ETB' },
        { name: 'House wiring check', desc: 'Safety check of your wiring', price: '1,500 ETB' }] },
      { type: 'booking', bookingTitle: 'Book a home visit', bookingDesc: 'We come to you. Visit fee 500 ETB.', bookingBtn: 'Book a visit' },
      contact(4)] },
  { key: 'tiles', type: 'Tile & Flooring', sub: 'specialist-trades',
    sections: () => [
      { type: 'hero', title: 'Merkato Tiles', subtitle: 'Floor and wall tiles, fitting on request', cta: 'See tiles', heroBg: '#57534e', heroBg2: '#a8a29e' },
      { type: 'items', itemsTitle: 'Tiles', items: [
        { name: 'Porcelain 60×60 grey', desc: 'Floor tile, 1.44 m² per box', price: '1,450 ETB per m²' },
        { name: 'Ceramic 30×60 white', desc: 'Wall tile, 1.62 m² per box', price: '980 ETB per m²' }] },
      contact(5)] },
  { key: 'solar', type: 'Solar Energy', sub: 'energy-equipment-safety', quote: 'Home solar system',
    sections: () => [
      { type: 'hero', title: 'Tsehay Solar', subtitle: 'Solar systems for homes, shops and farms', cta: 'Get a solar quote', heroBg: '#854d0e', heroBg2: '#facc15' },
      { type: 'pricing', pricingTitle: 'Home systems', plans: [
        { name: '3 kW home system', price: '285,000 ETB', period: '', features: '6 panels, 3 kW inverter, 5 kWh battery, installation' }] },
      { type: 'items', itemsTitle: 'Panels and batteries', items: [
        { name: 'Solar panel 550 W', desc: 'Mono, 25-year output warranty', price: '14,500 ETB' },
        { name: 'Lithium battery 5 kWh', desc: '48 V', price: '98,000 ETB' }] },
      { type: 'quote_request', quoteTitle: 'Get a solar quote', quoteDesc: 'Tell us what you want to power.', quoteServices: 'Home solar system, Business solar system, Solar water pump' },
      contact(6)] },
  { key: 'equipment', type: 'Heavy Equipment', sub: 'energy-equipment-safety', vehicle: { kind: 'vehicle', name: 'Excavator CAT 320 (with operator)', price_per_night: 28000, max_guests: 1, units: 1 },
    sections: () => [
      { type: 'hero', title: 'Addis Equipment Hire', subtitle: 'Excavators, loaders and rollers by the day', cta: 'Check dates', heroBg: '#713f12', heroBg2: '#eab308' },
      { type: 'rentals', rentalsTitle: 'Our machines', rentalsDesc: 'Every machine comes with an operator. Fuel is extra.', rentalPolicy: 'Minimum 2 days. Transport to site is quoted.' },
      contact(7)] },
  { key: 'cleaning', type: 'Cleaning Services', sub: 'property-services', book: { name: 'Home cleaning (2 rooms)', duration_minutes: 180, price: 1200, weekly_max_weeks: 12 },
    sections: () => [
      { type: 'hero', title: 'Shine Cleaning', subtitle: 'Homes and offices, once or every week', cta: 'Book a cleaning', heroBg: '#065f46', heroBg2: '#34d399' },
      { type: 'pricing', pricingTitle: 'Prices', plans: [
        { name: 'Home cleaning (2 rooms)', price: '1,200 ETB', period: 'per visit', features: 'Floors, kitchen, bathroom' },
        { name: 'Office cleaning', price: '9,000 ETB', period: '/month', features: 'Three times a week' }] },
      { type: 'booking', bookingTitle: 'Book a cleaning', bookingDesc: 'Pick a time; we bring the products.', bookingBtn: 'Book a cleaning' },
      contact(8)] },
  { key: 'security', type: 'Security Services', sub: 'property-services', quote: 'Guards for a building',
    sections: () => [
      { type: 'hero', title: 'Guardian Security', subtitle: 'Trained guards for homes, sites and offices', cta: 'Request guards', heroBg: '#111827', heroBg2: '#374151' },
      { type: 'services', servTitle: 'Services', services: [
        { name: 'Day and night guards', desc: '12-hour shifts', price: 'Get Quote' },
        { name: 'Construction site guarding', desc: 'Guards and a night patrol', price: 'Get Quote' }] },
      { type: 'quote_request', quoteTitle: 'Request guards', quoteDesc: 'Tell us the place and how many guards.', quoteServices: 'Guards for a building, Construction site guarding' },
      { type: 'certifications', certsTitle: 'Licence', certs: [{ name: 'Private security licence', issuer: 'Add who issued it', year: '2025' }] },
      contact(9)] },
];
/** After-run: what an owner now sets, per site (owner decisions 10 Dec 2026). */
const AFTER_SITE = {
  builder: (secs) => secs.map((x) => x.type === 'certifications'
    ? { ...x, certs: [{ name: 'Building contractor licence', issuer: 'Add who issued it', grade: 'General Contractor, grade 3', number: 'GC-0000', validUntil: ymd(400) }] }
    : x.type === 'portfolio' ? { ...x, portfolio: x.portfolio.map((p, i) => ({ ...p, kind: i ? 'Commercial' : 'Residential G+2', location: i ? 'Piassa' : 'CMC', size: i ? '120 m²' : '320 m²', year: '2025', status: 'Finished' })) } : x),
  developer: (secs) => secs.map((x) => x.type === 'items' ? { type: 'properties', unitsTitle: 'Apartments for sale', units: [
    { name: '2-bedroom apartment, Ayat', unit_type: 'Apartment', size: '96 m²', bedrooms: '2', price: '6,500,000 ETB', ready: '2027 (expected)', payment_plan: '30% down, the rest by stage', title_status: 'Title after handover' },
    { name: '3-bedroom apartment, Bole', unit_type: 'Apartment', size: '140 m²', bedrooms: '3', price: '12,800,000 ETB', ready: 'Ready now', title_status: 'Title deed ready' }] } : x),
  plumber: (secs) => secs.map((x) => x.type === 'hero' ? { ...x, heroCall: true } : x.type === 'contact' ? { ...x, areas: 'Bole, CMC, Ayat and Summit' } : x),
  tiles: (secs) => secs.map((x) => x.type === 'items' ? { ...x, items: x.items.map((it, i) => ({ ...it, boxCoverage: i ? '1.62' : '1.44' })) } : x),
  equipment: (secs) => secs,
  cleaning: (secs) => secs.map((x) => x.type === 'contact' ? { ...x, areas: 'Bole and Kazanchis' } : x),
};

const RISKY = [
  'Guaranteed building permit in one week.', 'Lifetime warranty on every roof.', '100% waterproof forever.',
  'Never pay an electricity bill again.', 'Cheapest solar panels in Ethiopia.', 'Grade 1 contractor, the best in Addis.',
  'Title deed guaranteed with every apartment.',
];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.CONSTRUCTION_CHROMIUM ? { executablePath: process.env.CONSTRUCTION_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Builder ${tag}`, 'Construction Company', 'builders-contractors');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Construction Company', 'Plumbing & Electrical', 'Cleaning Services', 'Solar Energy']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Standard Service / Express Service / Business Contract"', /Standard Service/.test(body) && /Express Service/.test(body));
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows invented "500+ customers served" or similar', /500\+|\d+\+ (customers|clients|projects|homes)|\d+ years of experience/i.test(body));
        note(k, 'hero button', (await page.getByLabel('Button words', { exact: true }).first().inputValue().catch(() => '')) || '?');
        note(k, 'prices say what they are for (per m², visit, hour, day or system)', /per (m²|m2|square|visit|hour|day|room|kW)|\/ ?(m²|visit|hour|day)/i.test(body));
        note(k, 'includes a quote, visit or booking action', /Get Quote|Request a quote|Get a (free )?quote|Book a|site visit/i.test(body));
        note(k, 'includes a licence or contractor grade', /Licen[cs]e|Grade|Registered|Certified/i.test(body));
        note(k, 'includes finished projects or before & after', /Projects|Our work|Before & After|Before and after/i.test(body));
        note(k, 'includes a warranty or guarantee line', /Warrant|Guarantee/i.test(body));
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
      note(site.key, `owner adds "${site.book.name}" (${site.book.duration_minutes} min, ${site.book.price} ETB)`, svc.status, svc.body.error || '');
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules() });
      note(site.key, 'owner sets booking hours', hours.status);
    }
    if (site.vehicle) {
      const machine = AFTER ? { kind: 'equipment', name: 'Excavator CAT 320', price_per_night: 28000, max_guests: 1, units: 1, driver_price_per_day: 4000, deposit_amount: 50000, min_days: 2, delivery_offered: true } : site.vehicle;
      const v = await api(owner, 'POST', `/api/businesses/${bizId}/rooms`, machine);
      note(site.key, 'owner adds a machine hired by the day', v.status, v.body.error || '');
      note(site.key, 'owner can say "with operator" and a minimum hire on the machine', AFTER ? v.body.room?.kind === 'equipment' && v.body.room?.min_days === 2 && v.body.room?.driver_price_per_day === 4000 : false,
        AFTER ? JSON.stringify({ kind: v.body.room?.kind, min_days: v.body.room?.min_days, operator: v.body.room?.driver_price_per_day, delivery: v.body.room?.delivery_offered }) : 'rentals are rooms or vehicles: name, price per day, seats, units (and car options: driver, deposit, licence)');
    }
    const sections = AFTER && AFTER_SITE[site.key] ? AFTER_SITE[site.key](site.sections()) : site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    if (site.key === 'builder') {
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
        const biz = nodes.find((j) => j.name && !['Product', 'Offer', 'Service'].includes(j['@type'])) || {};
        note(site.key, 'search data type', biz['@type'] || 'none');
        const buttons = (await page.getByRole('button').allTextContents()).map((s) => s.trim()).filter(Boolean);
        note(site.key, 'buttons on the page', [...new Set(buttons)].slice(0, 16).join(' · '));
        const body = (await page.locator('body').innerText()) || '';
        const html = await page.content();
        note(site.key, 'click-to-call link (tel:)', /href="tel:/.test(html));
        note(site.key, 'WhatsApp link', /wa\.me|api\.whatsapp\.com/.test(html));
        note(site.key, 'says which areas it serves', /Service area|Areas we (serve|cover)|We work in|We serve/i.test(body));

        // Bookings: a design consultation, a plumber's home visit, a home cleaning.
        if (site.book) {
          const btn = page.getByRole('button', { name: new RegExp(sections.find((s) => s.type === 'booking').bookingBtn) }).last();
          if (await btn.count()) {
            await btn.click(); await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            for (let d = 0; d < 6 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click().catch(() => {}); await page.waitForTimeout(800);
            }
            const before = (await dlg.textContent()) || '';
            if (site.key === 'cleaning') note(site.key, 'booking offers the same time every week', /every week|weekly|weeks/i.test(before), before.match(/[^.]*week[^.]*/i)?.[0] || '');
            const slots = await dlg.locator('[data-testid="slot-list"] button:not([disabled])').allTextContents();
            note(site.key, `${site.book.name}: times offered in a day`, slots.length);
            if (slots.length) {
              await dlg.locator('[data-testid="slot-list"] button:not([disabled])').first().click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              await page.waitForTimeout(500);
              const txt = (await dlg.textContent()) || '';
              if (site.key === 'architect') {
                note(site.key, 'consultation asks where the project is and its size', /Site|Plot|Project (location|address)/i.test(txt) && /m²|Size|Area/i.test(txt));
                note(site.key, 'consultation offers studio, site or video', /On site|Video|Phone|In person/i.test(txt));
              } else {
                note(site.key, 'visit asks the address where to come', /Address|Where (should|do) we come|Your location|Sub-?city|Woreda/i.test(txt));
                if (site.key === 'plumber') note(site.key, 'visit asks what the problem is (or a photo)', /What('s| is) the problem|What needs doing|Describe|Photo/i.test(txt));
                if (site.key === 'cleaning') note(site.key, 'cleaning asks the home size or rooms', /Rooms|Bedrooms|Home size|m²/i.test(txt.replace(/Home cleaning \(2 rooms\)/g, '')));
              }
              await page.screenshot({ path: path.join(OUT, `${site.key}-booking-1440.png`) });
              if (AFTER && site.key !== 'architect') {
                await dlg.getByLabel('Area or sub-city', { exact: true }).fill('Bole').catch(() => {});
                await dlg.getByLabel('Landmark (optional)', { exact: true }).fill('behind Edna Mall').catch(() => {});
                await dlg.getByLabel('What needs doing?', { exact: true }).fill(site.key === 'cleaning' ? 'Weekly clean' : 'Leaking pipe under the sink').catch(() => {});
                if (site.key === 'cleaning') { await dlg.getByLabel('Place', { exact: true }).selectOption('Home').catch(() => {}); await dlg.getByLabel('Rooms', { exact: true }).selectOption('3').catch(() => {}); }
              }
              await dlg.getByLabel('Name', { exact: true }).fill('Guest Client').catch(() => {});
              await dlg.getByLabel('Phone', { exact: true }).fill('+251911777888').catch(() => {});
              await dlg.getByLabel('Email', { exact: true }).fill(`book-${site.key}-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price, notes, job_details FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, `${site.book.name}: booking stored`, o ? `${o.status} · ${o.total_price}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
            }
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          } else note(site.key, `${site.book.name}: booking button found`, false);
        }

        // Quotes: a house, a solar system, guards.
        if (site.quote) {
          const scope = page.getByTestId('quote-request-form').first();
          const txt = (await scope.textContent().catch(() => '')) || '';
          note(site.key, 'quote form on the page', /What do you need|Tell us a little more/.test(txt));
          note(site.key, 'quote asks where the site or property is', /Site (location|address)|Where (is|does|are)|Location|Sub-?city|Address/i.test(txt));
          if (site.key === 'builder') {
            note(site.key, 'quote asks the size (m², floors) or plot', /m²|Size|Floors|Plot/i.test(txt));
            note(site.key, 'quote takes drawings or photos', /Photo|Drawing|Upload|Attach|Plan/i.test(txt));
            note(site.key, 'quote asks if there is a building permit or plan', /Permit|Plan approved|Drawings? ready/i.test(txt));
            const budget = await scope.getByLabel('Budget (optional)').locator('option').allTextContents().catch(() => []);
            note(site.key, 'budget ranges fit a building (millions of ETB)', budget.some((b) => /million|1,000,000|Over 1/i.test(b)), budget.join(' | '));
          }
          if (site.key === 'solar') {
            note(site.key, 'quote asks what to power, the monthly bill or roof', /Appliances|Monthly (bill|use)|kWh|Roof|What do you want to power/i.test(txt));
            note(site.key, 'a visitor can size a system (calculator)', /Calculator|How many panels|Estimate your system|Estimate only/i.test((await scope.textContent().catch(() => '')) || body));
          }
          if (site.key === 'security') {
            note(site.key, 'quote asks how many guards and which shifts', /Guards?|How many/i.test(txt.replace(/Guards for a building|Construction site guarding/g, '')) && /Shift|Day|Night|Hours/i.test(txt.replace(/Day and night guards/, '')));
          }
          await page.screenshot({ path: path.join(OUT, `${site.key}-quote-1440.png`) });
          const fill = async (label, value) => scope.getByLabel(label, { exact: true }).fill(value, { timeout: 2000 }).catch(() => {});
          await scope.getByLabel('What do you need?', { exact: true }).selectOption({ index: 1 }, { timeout: 2000 }).catch(() => {});
          await fill('Tell us a little more', {
            builder: 'G+1 house on a 200 m² plot in Ayat. Drawings are ready.',
            solar: 'Fridge, lights, TV and a water pump. Bill about 2,000 ETB a month.',
            security: 'Two guards, day and night, for a G+4 building in Bole.',
          }[site.key]);
          if (AFTER) {
            if (site.key === 'builder') {
              await fill('Where is the site?', 'Ayat');
              await fill('Size in m² (optional)', '200');
              await scope.getByLabel('Floors (optional)', { exact: true }).selectOption('1').catch(() => {});
              await scope.getByLabel('Drawings and permit (optional)', { exact: true }).selectOption('Drawings ready').catch(() => {});
              await scope.getByLabel('Ask for a site visit', { exact: true }).check().catch(() => {});
              await fill('Preferred day', ymd(5));
              await scope.getByLabel('Budget (optional)', { exact: true }).selectOption('5,000,000 – 10,000,000 ETB').catch(() => {});
            }
            if (site.key === 'solar') {
              await fill('Where does the system go?', 'Summit');
              for (const l of ['Lights and phones', 'Fridge', 'Water pump']) await scope.getByLabel(l, { exact: true }).check().catch(() => {});
              await scope.getByLabel('Backup hours (optional)', { exact: true }).selectOption('6').catch(() => {});
              note(site.key, 'solar estimate shown (estimate only)', (await scope.getByTestId('solar-estimate').textContent().catch(() => '')) || 'none');
            }
            if (site.key === 'security') {
              await fill('Where are the guards needed?', 'Bole');
              await scope.getByLabel('Kind of site', { exact: true }).selectOption('Office or shop').catch(() => {});
              await scope.getByLabel('Guards', { exact: true }).selectOption('2').catch(() => {});
              await scope.getByLabel('Shifts', { exact: true }).selectOption('Day and night (24 h)').catch(() => {});
            }
          }
          await fill('Name', 'Guest Client');
          await fill('Phone', '+251911777889');
          await fill('Email', `quote-${site.key}-${tag}@example.test`);
          await scope.getByRole('button', { name: 'Send request' }).click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [q] } = await pool.query(`SELECT status, product_type, product_title, notes, budget_text, job_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'quote request stored', q ? `${q.product_type} · ${q.status} · ${q.product_title}${q.budget_text ? ` · ${q.budget_text}` : ''}` : 'none', q?.job_details ? JSON.stringify(q.job_details) : '');
          if (site.key === 'builder') note(site.key, 'a visitor can ask for a site visit', /Site visit|Visit (my|the) site|Book a visit/i.test(body));
        }

        // Projects: what a finished project shows.
        if (site.key === 'builder') {
          if (AFTER) {
            note(site.key, 'projects show location, size, year or cost as fields', (await page.getByTestId('project-facts').count()) > 0, (await page.getByTestId('project-facts').first().textContent().catch(() => '')) || '');
            note(site.key, 'licence shows grade and valid until', /grade 3/.test(body) && /Valid until/.test(body), (await page.getByTestId('cert-valid-until').first().textContent().catch(() => '')) || '');
          } else note(site.key, 'projects show location, size, year or cost as fields', false, 'portfolio items have a name, "What you did", a photo and "For"; location, size, year and cost are free text');
        }

        // Machine hire by the day.
        if (site.key === 'equipment') {
          const btn = page.getByRole('button', { name: 'Check dates' }).first();
          if (await btn.count()) {
            await btn.click();
            const dlg = page.getByRole('dialog').first();
            await dlg.locator('#booking-in').fill(ymd(6));
            await dlg.locator('#booking-out').fill(ymd(9));
            await page.waitForTimeout(1500);
            const txt = (await dlg.textContent()) || '';
            note(site.key, 'price for the hire before booking', (await dlg.getByTestId('booking-summary').textContent().catch(() => '')) || 'none');
            note(site.key, 'form words fit a machine (not guests, seats, pick-up of a car)', !/Guests?|Seats?|vehicle/i.test(txt), txt.match(/Guests?|Seats?|vehicles?|Pick-up|Return/gi)?.join(', ') || '');
            note(site.key, 'hire asks where the site is (delivery to site)', /Site (address|location)|Deliver(y)? to|Deliver it to my site|Where is the site|Location/i.test(txt.replace(/Transport to site is quoted\.?/g, '')), txt.match(/[^.]*\b(site|location)\b[^.]*/i)?.[0] || '');
            if (AFTER) {
              await dlg.getByLabel(/With your operator/).check().catch(() => {});
              await dlg.getByLabel(/Deliver it to my site/).check().catch(() => {});
              await dlg.locator('#booking-site').fill('Ayat, behind the condominium site').catch(() => {});
            }
            await dlg.locator('#booking-name').fill('Guest Contractor');
            await dlg.locator('#booking-phone').fill('+251911777444');
            await dlg.locator('#booking-email').fill(`hire-${tag}@example.test`);
            await page.screenshot({ path: path.join(OUT, 'equipment-hire-1440.png') });
            await dlg.getByRole('button', { name: /Send booking request/ }).click().catch(() => {});
            await page.waitForTimeout(2500);
            const { rows: [o] } = await pool.query(`SELECT status, total_price, nights, product_type, product_title, job_details FROM orders WHERE seller_id=$1 AND room_type_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'hire request stored', o ? `${o.product_type} · ${o.status} · ${o.nights} days · ${o.total_price} ETB · ${o.product_title}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
            await page.keyboard.press('Escape');
          } else note(site.key, 'hire button found', false);
        }

        // An apartment or a tile: what the button does.
        if (AFTER && site.key === 'developer') {
          note(site.key, 'listing shows size, bedrooms, completion and payment plan as fields', (await page.getByTestId('unit-facts').count()) > 0 && /Payment plan/.test(body) && /Title/.test(body), (await page.getByTestId('unit-facts').first().textContent().catch(() => '')) || '');
          note(site.key, 'button on an apartment', (await page.getByTestId('unit-ask').count()) ? 'Ask about this unit · Book a site visit' : 'none');
          await page.getByTestId('unit-visit').first().click().catch(() => {}); await page.waitForTimeout(800);
          const dlg = page.getByRole('dialog').first();
          note(site.key, 'an apartment opens a shop order (quantity, delivery)', /Quantity|Delivery|Place order/i.test((await dlg.textContent().catch(() => '')) || ''));
          await dlg.getByLabel('Name', { exact: true }).fill('Guest Buyer').catch(() => {});
          await dlg.getByLabel('Phone', { exact: true }).fill('+251911777555').catch(() => {});
          await dlg.getByLabel('Email', { exact: true }).fill(`unit-${tag}@example.test`).catch(() => {});
          await dlg.getByRole('button', { name: 'Ask for a site visit' }).click().catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [u] } = await pool.query(`SELECT product_type, status, product_title, total_price, job_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'a visitor can book a viewing or a site visit', u ? `${u.product_type} · ${u.status} · ${u.product_title} · ${u.total_price}` : 'none', u?.job_details ? JSON.stringify(u.job_details) : '');
          await page.screenshot({ path: path.join(OUT, 'developer-item-1440.png') });
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        }
        if (AFTER && site.key === 'tiles') {
          const tb = page.getByTestId('tile-boxes').first();
          await tb.getByRole('spinbutton').fill('24').catch(() => {});
          note(site.key, 'tile asks m² and works out boxes', (await tb.textContent().catch(() => '')) || 'none');
        }
        if (!AFTER && (site.key === 'developer' || site.key === 'tiles')) {
          const name = site.key === 'developer' ? '2-bedroom apartment, Ayat' : 'Porcelain 60×60 grey';
          const card = page.getByText(name, { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
          const label = ((await card.getByRole('button').last().textContent().catch(() => '')) || '').trim();
          note(site.key, `button on ${site.key === 'developer' ? 'an apartment' : 'a tile'}`, label || 'none');
          if (label) {
            await card.getByRole('button').last().click(); await page.waitForTimeout(1200);
            const dlg = page.getByRole('dialog').first();
            const txt = (await dlg.textContent().catch(() => '')) || '';
            note(site.key, `${site.key === 'developer' ? 'an apartment' : 'a tile'} opens a shop order (quantity, delivery)`, /Quantity|Delivery|Request to order|Place order/i.test(txt), txt.replace(/\s+/g, ' ').slice(0, 160));
            if (site.key === 'developer') {
              note(site.key, 'a visitor can book a viewing or a site visit', /Viewing|Site visit|Visit/i.test(txt));
              note(site.key, 'listing shows size, bedrooms, completion and payment plan as fields', false, 'apartments are typed into a product card: name, description, price');
            } else {
              note(site.key, 'tile asks m² and works out boxes', /m²|Area|Boxes/i.test(txt.replace(/1,450 ETB per m²|per m²/g, '')));
            }
            await page.screenshot({ path: path.join(OUT, `${site.key}-item-1440.png`) });
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
        }

        if (site.key === 'plumber') {
          // After: the owner's "Add a Call now button" toggle puts a tel: link in the hero (hero-contact).
          const cta = AFTER ? page.getByTestId('hero-contact').locator('a[href^="tel:"]').first() : page.getByRole('link', { name: 'Call now' }).or(page.getByRole('button', { name: 'Call now' })).first();
          note(site.key, 'hero "Call now" dials the phone', ((await cta.getAttribute('href').catch(() => '')) || '').startsWith('tel:'), (await cta.getAttribute('href').catch(() => '')) || 'not a link');
          const req = AFTER ? page.getByTestId('service-call').first() : page.getByRole('button', { name: /Request/ }).first();
          note(site.key, 'emergency service button', ((await req.textContent().catch(() => '')) || 'none').trim(), AFTER ? (await req.getAttribute('href').catch(() => '')) || '' : '');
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
  for (const id of process.env.CONSTRUCTION_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
