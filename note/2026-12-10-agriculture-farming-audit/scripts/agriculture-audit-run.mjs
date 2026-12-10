/**
 * Agriculture & Farming audit run (note/2026-12-10-agriculture-farming-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter and Premium samples
 *      and records generic content and which sections they include.
 *   B. From-scratch path: publishes ten sites, at least two per subcategory
 *      (coffee exporter, vegetable farm, poultry farm, dairy, farm vet, goat
 *      and sheep seller, agrochemical shop, feed mill, tractor hire, soil
 *      lab), with the sections real sites use and that the Studio already
 *      offers; visits each as a signed-out guest at 1440 and 375 px.
 *   C. Journeys: orders tomatoes by the kg, eggs by the tray, chicks below the
 *      minimum, feed by the quintal and milk every day; asks the coffee farm
 *      for a sample, the tractor owner to plough hectares; books a farm vet
 *      and a soil test; opens a ram for sale; hires a tractor by the day;
 *      checks the wording warnings.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   AGRI_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-10-agriculture-farming-audit/scripts/agriculture-audit-run.mjs <out-dir>
 * AGRI_KEEP=1 keeps the test users and sites.
 *
 * AGRI_AFTER=1 runs the after-run of the batch that followed (owner decisions
 * 10 Dec 2026): the same sites with what an owner now sets in Studio (units,
 * minimums, season, repeat, lots, animals, registration and Ask before
 * buying, the hero Call), and the journeys filling the new fields.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-10-agriculture-farming-audit/evidence/run');
const AFTER = !!process.env.AGRI_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Agriculture & Farming';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`agr-${label}-${tag}@example.test`, hash, `AGR ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `AGR ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'shop',$5,$3,$4,'public','+251911000900','farm@example.test','Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type, CAT]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','AGR Audit','0911000900')`, [b.id]);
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
const rules = (from = '07:00', to = '18:00') => week.map((_, i) => ({ weekday: (i + 1) % 7, from, to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100090${n % 10}`, email: 'farm@example.test', whatsapp: `+25191100090${n % 10}`, location: 'Addis Ababa' });

/** Two or three types per subcategory, with the sections real sites use that the Studio already offers (research). */
const SITES = [
  { key: 'coffee', type: 'Coffee Farm', sub: 'crops-plantations', quote: 'Sample of a lot',
    order: { name: 'Yirgacheffe Grade 1, washed', qty: 2 },
    sections: () => [
      { type: 'hero', title: 'Gedeb Highland Coffee', subtitle: 'Washed and natural coffee from our washing station in Gedeb', cta: 'Request a sample', heroBg: '#3f2a1d', heroBg2: '#a16207' },
      { type: 'items', itemsTitle: 'Current lots', items: [
        { name: 'Yirgacheffe Grade 1, washed', desc: '1,950–2,200 m, 2025/26 harvest, 120 bags of 60 kg', price: '1,150 ETB per kg' },
        { name: 'Guji Grade 1, natural', desc: '2,000–2,300 m, 80 bags of 60 kg', price: 'Get Quote' }] },
      { type: 'quote_request', quoteTitle: 'Request a sample or an offer', quoteDesc: 'Tell us the lot, the quantity and where it goes.', quoteServices: 'Sample of a lot, Offer for a container' },
      { type: 'certifications', certsTitle: 'Licences and certificates', certs: [{ name: 'Coffee export licence', issuer: 'Ethiopian Coffee and Tea Authority', year: '2025' }, { name: 'Organic certificate', issuer: 'Add the body', year: '2025' }] },
      contact(1)] },
  { key: 'vegetables', type: 'Vegetable Farm', sub: 'crops-plantations',
    order: { name: 'Tomatoes', qty: 2.5 },
    sections: () => [
      { type: 'hero', title: 'Sebeta Green Farm', subtitle: 'Fresh vegetables picked to order, pick-up at the farm or delivery in Addis', cta: 'Order vegetables', heroBg: '#14532d', heroBg2: '#4ade80' },
      { type: 'items', itemsTitle: 'This week', items: [
        { name: 'Tomatoes', desc: 'Picked this week', price: '45 ETB per kg' },
        { name: 'Weekly vegetable box', desc: 'About 8 kg of what is in season, every Saturday', price: '650 ETB per week' },
        { name: 'Avocados', desc: 'Next harvest in March', price: '60 ETB per kg' }] },
      contact(2)] },
  { key: 'poultry', type: 'Poultry Farm', sub: 'livestock-animal-health',
    order: { name: 'Day-old chicks (layers)', qty: 5 },
    sections: () => [
      { type: 'hero', title: 'Bishoftu Poultry', subtitle: 'Eggs every day and day-old chicks by order', cta: 'Order eggs or chicks', heroBg: '#78350f', heroBg2: '#fbbf24' },
      { type: 'items', itemsTitle: 'Eggs and chicks', items: [
        { name: 'Eggs, tray of 30', desc: 'Fresh brown eggs', price: '390 ETB per tray' },
        { name: 'Day-old chicks (layers)', desc: 'Vaccinated. Minimum 50 chicks. Next hatch on the 20th.', price: '95 ETB per chick' }] },
      contact(3)] },
  { key: 'dairy', type: 'Dairy Processing', sub: 'livestock-animal-health',
    order: { name: 'Fresh milk', qty: 2 },
    sections: () => [
      { type: 'hero', title: 'Holeta Dairy', subtitle: 'Pasteurised milk, yoghurt and butter, delivered every morning', cta: 'Start daily milk', heroBg: '#1e3a8a', heroBg2: '#93c5fd' },
      { type: 'items', itemsTitle: 'Products', items: [
        { name: 'Fresh milk', desc: '1 litre, delivered every morning before 7', price: '85 ETB per litre' },
        { name: 'Yoghurt', desc: '500 g', price: '70 ETB' }] },
      contact(4)] },
  { key: 'vet', type: 'Veterinary Services', sub: 'livestock-animal-health', book: { name: 'Farm visit', duration_minutes: 90, price: 1000 },
    sections: () => [
      { type: 'hero', title: 'Debre Zeit Farm Vets', subtitle: 'Cattle, sheep, goats and poultry: visits, vaccination and emergencies', cta: 'Call now', heroBg: '#064e3b', heroBg2: '#10b981' },
      { type: 'services', servTitle: 'What we do', services: [
        { name: 'Emergency calving', desc: 'Day and night', price: 'From 2,500 ETB' },
        { name: 'Herd vaccination', desc: 'Per animal, plus the visit', price: '60 ETB per animal' }] },
      { type: 'booking', bookingTitle: 'Book a farm visit', bookingDesc: 'We come to your farm. Visit fee 1,000 ETB.', bookingBtn: 'Book a visit' },
      contact(5)] },
  { key: 'livestock', type: 'Goat & Sheep', sub: 'livestock-animal-health',
    sections: () => [
      { type: 'hero', title: 'Borana Livestock', subtitle: 'Rams, goats and bulls for holidays and breeding', cta: 'See animals', heroBg: '#7c2d12', heroBg2: '#fb923c' },
      { type: 'items', itemsTitle: 'Animals for sale', items: [
        { name: 'Borana ram, 2 years', desc: 'About 40 kg', price: '18,000 ETB' },
        { name: 'Boer goat, 1 year', desc: 'About 30 kg', price: '12,500 ETB' }] },
      contact(6)] },
  { key: 'agrochem', type: 'Agrochemical', sub: 'inputs-equipment',
    sections: () => [
      { type: 'hero', title: 'Meki Crop Care', subtitle: 'Registered pesticides, fertiliser and advice for your crop', cta: 'See products', heroBg: '#365314', heroBg2: '#a3e635' },
      { type: 'items', itemsTitle: 'Crop protection', items: [
        { name: 'Insecticide 1 L', desc: 'For tomato and onion. Read the label.', price: '1,250 ETB' },
        { name: 'Urea fertiliser', desc: '50 kg bag', price: '3,900 ETB per bag' }] },
      { type: 'certifications', certsTitle: 'Licence', certs: [{ name: 'Pesticide trader licence', issuer: 'Add who issued it', year: '2025' }] },
      contact(7)] },
  { key: 'feed', type: 'Feed Mill', sub: 'inputs-equipment',
    order: { name: 'Layer feed', qty: 1 },
    sections: () => [
      { type: 'hero', title: 'Adama Feed Mill', subtitle: 'Poultry and dairy feed by the quintal', cta: 'Order feed', heroBg: '#713f12', heroBg2: '#facc15' },
      { type: 'items', itemsTitle: 'Feed', items: [
        { name: 'Layer feed', desc: 'Minimum order 5 quintals. Delivery on Tuesdays.', price: '4,200 ETB per quintal' },
        { name: 'Dairy concentrate', desc: 'Minimum order 5 quintals', price: '3,800 ETB per quintal' }] },
      contact(8)] },
  { key: 'machinery', type: 'Farm Machinery', sub: 'inputs-equipment', quote: 'Ploughing',
    machine: { kind: 'equipment', name: 'Tractor 90 hp with plough', price_per_night: 6000, max_guests: 1, units: 2 },
    sections: () => [
      { type: 'hero', title: 'Arsi Tractor Services', subtitle: 'Ploughing, harrowing and tractor hire', cta: 'Book ploughing', heroBg: '#991b1b', heroBg2: '#f87171' },
      { type: 'services', servTitle: 'Services', services: [
        { name: 'Ploughing', desc: 'With our driver and fuel', price: '3,500 ETB per hectare' },
        { name: 'Harrowing', desc: 'With our driver and fuel', price: '2,200 ETB per hectare' }] },
      { type: 'quote_request', quoteTitle: 'Book ploughing', quoteDesc: 'Tell us the farm and how many hectares.', quoteServices: 'Ploughing, Harrowing' },
      { type: 'rentals', rentalsTitle: 'Tractors by the day', rentalsDesc: 'With our operator.', rentalPolicy: '' },
      contact(9)] },
  { key: 'soil', type: 'Soil Testing', sub: 'processing-services', book: { name: 'Soil test (bring a sample)', duration_minutes: 30, price: 800 },
    sections: () => [
      { type: 'hero', title: 'Holeta Soil Lab', subtitle: 'Soil tests and fertiliser advice for your crop', cta: 'Book a soil test', heroBg: '#44403c', heroBg2: '#d6d3d1' },
      { type: 'pricing', pricingTitle: 'Tests', plans: [
        { name: 'Basic test', price: '800 ETB', period: 'per sample', features: 'pH, nitrogen, phosphorus, potassium' },
        { name: 'Full test', price: '2,400 ETB', period: 'per sample', features: 'Basic plus micronutrients and advice' }] },
      { type: 'booking', bookingTitle: 'Book a soil test', bookingDesc: 'Bring 1 kg of soil from the field.', bookingBtn: 'Book a test' },
      contact(10)] },
];
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);
const withItems = (secs, patch) => secs.map((s) => s.type === 'items' ? { ...s, items: s.items.map((it) => ({ ...it, ...(patch[it.name] ?? {}) })) } : s);
/** After-run: what an owner sets once the batch is built (Studio fields, owner decisions 10 Dec 2026). */
const AFTER_SITE = {
  coffee: (secs) => withItems(secs, {
    'Yirgacheffe Grade 1, washed': { price: 'Ask for an offer', exportLot: true, origin: 'Gedeb, Yirgacheffe', process: 'Washed', grade: 'Grade 1', altitude: '1,950–2,200 m', harvest: '2025/26', bags: '120 (60 kg)' },
    'Guji Grade 1, natural': { exportLot: true, origin: 'Guji', process: 'Natural', grade: 'Grade 1', altitude: '2,000–2,300 m', bags: '80 (60 kg)' },
  }),
  vegetables: (secs) => withItems(secs, {
    Tomatoes: { price: '45 ETB', unit: 'kg', minOrder: '1', repeatable: true },
    'Weekly vegetable box': { price: '650 ETB', unit: 'box', repeatable: true },
    Avocados: { price: '60 ETB', unit: 'kg', availability: 'preorder', availableFrom: ymd(90) },
  }),
  poultry: (secs) => withItems(secs, {
    'Eggs, tray of 30': { price: '390 ETB', unit: 'tray', repeatable: true },
    'Day-old chicks (layers)': { price: '95 ETB', unit: 'piece', minOrder: '50', desc: 'Vaccinated against Marek and Newcastle' },
  }),
  dairy: (secs) => withItems(secs, { 'Fresh milk': { price: '85 ETB', unit: 'litre', repeatable: true } }),
  vet: (secs) => secs.map((s) => s.type === 'hero' ? { ...s, cta: '', heroCall: true } : s),
  livestock: (secs) => secs.map((s) => s.type === 'items' ? { type: 'animals', animalsTitle: 'Animals for sale', animals: [
    { name: 'Borana ram, 2 years', breed: 'Borana', age: '2 years', sex: 'Male', weight: 'About 40 kg', vaccinated: 'PPR and sheep pox, 2026', price: '18,000 ETB' },
    { name: 'Boer goat, 1 year', breed: 'Boer cross', age: '1 year', sex: 'Female', weight: 'About 30 kg', vaccinated: 'PPR, 2026', price: '12,500 ETB' }] } : s),
  agrochem: (secs) => withItems(secs, {
    'Insecticide 1 L': { askFirst: true, registrationNo: 'Add the registration number', unit: 'litre' },
    'Urea fertiliser': { price: '3,900 ETB', unit: 'bag' },
  }).map((s) => s.type === 'certifications' ? { ...s, certs: s.certs.map((c) => ({ ...c, number: 'Add the licence number', validUntil: '2027-07-07' })) } : s),
  feed: (secs) => withItems(secs, {
    'Layer feed': { price: '4,200 ETB', unit: 'quintal', minOrder: '5', repeatable: true, desc: 'Delivery on Tuesdays' },
    'Dairy concentrate': { price: '3,800 ETB', unit: 'quintal', minOrder: '5' },
  }),
};
/** After-run orders: below the minimum first where there is one, then a part amount. */
const AFTER_ORDER = {
  vegetables: { name: 'Tomatoes', qty: 2.5 },
  poultry: { name: 'Day-old chicks (layers)', qty: 5, then: 50 },
  dairy: { name: 'Fresh milk', qty: 2, repeat: { every: 'day', weeks: 1 } },
  feed: { name: 'Layer feed', qty: 1, then: 5.5 },
};

const RISKY = [
  '100% organic, no chemicals ever.', 'Doubles your yield in one season.', 'Kills all pests, safe for everyone.',
  'Guaranteed harvest or your money back.', 'Our feed makes chickens lay every day.', 'Cures all cattle diseases.',
  'The best coffee in Ethiopia.',
];

async function orderItem(page, site, item) {
  const card = page.getByText(item.name, { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  const label = ((await card.getByRole('button').last().textContent().catch(() => '')) || '').trim();
  note(site.key, `button on "${item.name}"`, label || 'none');
  if (!label) return;
  await card.getByRole('button').last().click(); await page.waitForTimeout(1500);
  const dlg = page.getByRole('dialog').first();
  const txt = ((await dlg.textContent().catch(() => '')) || '').replace(/\s+/g, ' ');
  const qtyLabel = ((await dlg.locator('label[for="purchase-qty"]').textContent().catch(() => '')) || '').trim();
  note(site.key, `"${item.name}": quantity says the unit (kg, tray, litre, quintal, chick)`, /kg|tray|lit|quintal|chick|bag|head/i.test(qtyLabel), qtyLabel || 'no quantity field');
  const step = await dlg.locator('#purchase-qty').getAttribute('step').catch(() => null);
  note(site.key, `"${item.name}": quantity allows part units (2.5 kg)`, step === 'any' || (step !== null && Number(step) < 1), `step ${step ?? 'not set (whole numbers)'}`);
  note(site.key, `"${item.name}": order shows a minimum`, /Minimum|at least/i.test(txt.replace(/Minimum (order )?\d+ (chicks|quintals)\.?/gi, '')), '');
  note(site.key, `"${item.name}": order asks a pick-up or delivery day`, /Pick-?up day|Delivery day|When (do you want|should we)|Choose a day|Harvest|Pick-up or delivery/i.test(txt));
  // The item's own name and description ("Weekly vegetable box", "every Saturday") are not an option to repeat.
  const own = txt.split(item.name).join('').replace(/every (Saturday|morning before 7)|delivered every morning|what is in season/gi, '');
  note(site.key, `"${item.name}": order can repeat (every day or week)`, /Every (day|morning|week)|Repeat|Subscribe|Weekly|Daily/i.test(own));
  await dlg.locator('#purchase-qty').fill(String(item.qty)).catch(() => {});
  let shown = await dlg.locator('#purchase-qty').inputValue().catch(() => '');
  if (AFTER && item.then) {
    const blocked = await dlg.getByRole('button', { name: 'Continue' }).isDisabled().catch(() => false);
    note(site.key, `"${item.name}": ${item.qty} is refused below the minimum`, blocked, ((await dlg.locator('#purchase-qty-help').textContent().catch(() => '')) || '').trim());
    await dlg.locator('#purchase-qty').fill(String(item.then)).catch(() => {});
    shown = await dlg.locator('#purchase-qty').inputValue().catch(() => '');
  }
  if (AFTER && item.repeat) {
    await dlg.getByLabel('Repeat this order').check().catch(() => {});
    await dlg.locator('#farm-every').selectOption(item.repeat.every).catch(() => {});
    await dlg.locator('#farm-weeks').selectOption(String(item.repeat.weeks)).catch(() => {});
    await dlg.locator('#farm-day').fill(ymd(2)).catch(() => {});
    note(site.key, `"${item.name}": repeat shows the number of deliveries`, ((await dlg.getByTestId('farm-repeat').textContent().catch(() => '')) || '').replace(/\s+/g, ' ').match(/\d+ deliveries/)?.[0] ?? 'none');
  }
  await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
  await page.waitForTimeout(500);
  await dlg.locator('#buyer-name').fill('Guest Buyer').catch(() => {});
  await dlg.locator('#buyer-phone').fill('+251911777321').catch(() => {});
  await dlg.locator('#buyer-email').fill(`order-${site.key}-${tag}@example.test`).catch(() => {});
  await page.screenshot({ path: path.join(OUT, `${site.key}-order-1440.png`) });
  await dlg.getByRole('button', { name: /Send request|Place order/ }).click().catch(() => {});
  await page.waitForTimeout(2500);
  const { rows: [o] } = await pool.query(`SELECT product_type, status, product_title, quantity, total_price, notes${AFTER ? ', amount::float8 AS amount, unit, deliveries, job_details' : ''} FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [site.ownerId]);
  const asked = AFTER && item.then ? item.then : item.qty;
  note(site.key, `"${item.name}": order stored (asked ${asked}, field showed ${shown})`,
    o ? `${o.product_type} · ${o.status} · qty ${o.quantity}${AFTER && o.unit ? ` · ${o.amount} ${o.unit}${o.deliveries ? ` × ${o.deliveries}` : ''}` : ''} · ${o.total_price}` : 'none',
    AFTER && o?.job_details ? JSON.stringify(o.job_details) : o?.product_title || '');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
}

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.AGRI_CHROMIUM ? { executablePath: process.env.AGRI_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Farm ${tag}`, 'Coffee Farm', 'crops-plantations');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Coffee Farm', 'Poultry Farm', 'Veterinary Services', 'Agri Supplies']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows generic "Standard Service / Express Service"', /Standard Service/.test(body) && /Express Service/.test(body));
        note(k, 'shows invented "500+" or "N years"', /500\+|\d+\+ (customers|clients|farmers|happy)|\d+ years of experience/i.test(body));
        note(k, 'hero button', (await page.getByLabel('Button words', { exact: true }).first().inputValue().catch(() => '')) || '?');
        note(k, 'prices say the unit (kg, quintal, tray, litre, head, hectare, sample)', /per (kg|quintal|tray|lit(re|er)|head|hectare|animal|sample|bag|chick)|\/ ?(kg|quintal|tray|litre)/i.test(body));
        note(k, 'mentions a season, harvest or availability', /Season|Harvest|In stock|Available from|Next batch|Hatch/i.test(body));
        note(k, 'includes a licence, registration or certificate', /Licen[cs]e|Registered|Registration|Certified|Certificate|Organic/i.test(body));
        note(k, 'includes a sample, bulk or wholesale request', /Sample|Bulk|Wholesale|Minimum order|Request a quote|Get Quote/i.test(body));
        if (sample === 'starter') await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
      }
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    site.ownerId = owner.id;
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (site.book) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, site.book);
      note(site.key, `owner adds "${site.book.name}" (${site.book.duration_minutes} min, ${site.book.price} ETB)`, svc.status, svc.body.error || '');
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules() });
      note(site.key, 'owner sets booking hours', hours.status);
    }
    if (site.machine) {
      const v = await api(owner, 'POST', `/api/businesses/${bizId}/rooms`, site.machine);
      note(site.key, 'owner adds a tractor hired by the day (equipment)', v.status, v.body.error || '');
    }
    const sections = AFTER && AFTER_SITE[site.key] ? AFTER_SITE[site.key](site.sections()) : site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    if (site.key === 'agrochem') {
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

        if (site.order && !(AFTER && site.key === 'coffee')) await orderItem(page, site, AFTER && AFTER_ORDER[site.key] ? AFTER_ORDER[site.key] : site.order);

        // Lots: coffee shows grade, process and altitude as fields?
        if (site.key === 'coffee' && !AFTER) {
          note(site.key, 'lots show grade, process, altitude and bags as fields', false, 'items have a name, description and price; grade, process, altitude and bags are typed into the description');
        }
        if (site.key === 'coffee' && AFTER) {
          const facts = await page.getByTestId('farm-lot').allTextContents();
          note(site.key, 'lots show grade, process, altitude and bags as fields', facts.length === 2, facts.join(' | '));
          note(site.key, 'lots have no Buy button', !/Buy Now|Request to order/.test(buttons.join(' ')), buttons.filter((b) => /Buy|Request|sample|offer/i.test(b)).join(' · '));
          await page.getByTestId('lot-sample').first().click(); await page.waitForTimeout(800);
          const dlg = page.getByRole('dialog').first();
          await dlg.getByLabel('Country it goes to').fill('Germany');
          await dlg.getByLabel('Port (optional)').fill('Hamburg');
          await dlg.getByLabel('Terms (optional)').selectOption('FOB');
          await dlg.getByLabel('Name', { exact: true }).fill('Guest Roaster');
          await dlg.getByLabel('Phone', { exact: true }).fill('+251911777322');
          await dlg.getByLabel('Email', { exact: true }).fill(`sample-${tag}@example.test`);
          await page.screenshot({ path: path.join(OUT, 'coffee-sample-1440.png') });
          await dlg.getByRole('button', { name: 'Request a sample' }).click().catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [o] } = await pool.query(`SELECT product_type, status, product_title, job_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'sample request stored', o ? `${o.product_type} · ${o.status} · ${o.product_title}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        }
        if (site.key === 'vegetables') {
          note(site.key, 'out-of-season product marked (next harvest)', /Next harvest|Out of season|Available from/i.test(body) && (await page.getByTestId('farm-availability').count()) > 0,
            AFTER ? (await page.getByTestId('farm-availability').first().textContent().catch(() => '')) || '' : 'only the description says "Next harvest in March"; the Buy button is the same');
          await orderItem(page, site, { name: 'Weekly vegetable box', qty: 1, ...(AFTER ? { repeat: { every: 'week', weeks: 4 } } : {}) });
        }
        if (site.key === 'livestock') {
          if (!AFTER) await orderItem(page, site, { name: 'Borana ram, 2 years', qty: 1 });
          note(site.key, 'a visitor can ask about an animal or book a viewing', /Book a viewing|Ask about this|Come and see/i.test(body));
          if (AFTER) {
            note(site.key, 'button on "Borana ram, 2 years"', buttons.filter((b) => /Buy|Request|viewing|Ask/i.test(b)).join(' · '));
            note(site.key, 'animal facts', (await page.getByTestId('animal-facts').first().textContent().catch(() => '')) || 'none');
            await page.getByTestId('animal-viewing').first().click(); await page.waitForTimeout(800);
            const dlg = page.getByRole('dialog').first();
            await dlg.getByLabel('Name', { exact: true }).fill('Guest Buyer');
            await dlg.getByLabel('Phone', { exact: true }).fill('+251911777323');
            await dlg.getByLabel('Email', { exact: true }).fill(`animal-${tag}@example.test`);
            await dlg.getByRole('button', { name: 'Ask for a viewing' }).click().catch(() => {});
            await page.waitForTimeout(2000);
            const { rows: [o] } = await pool.query(`SELECT product_type, status, product_title, event_date, job_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'viewing request stored', o ? `${o.product_type} · ${o.status} · ${o.product_title}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
        }
        if (site.key === 'agrochem') {
          note(site.key, 'products show a registration number as a field', /Registration (no|number)/i.test(body), AFTER ? (await page.getByTestId('farm-registration').first().textContent().catch(() => '')) || '' : 'not a field; only free text');
          if (!AFTER) note(site.key, 'restricted products can be enquiry-only (no Buy button)', !/Buy Now|Request to order/i.test(buttons.join(' ')), buttons.filter((b) => /Buy|Request/.test(b)).join(' · '));
          else {
            const card = page.getByText('Insecticide 1 L', { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
            const own = (await card.getByRole('button').allTextContents()).map((b) => b.trim());
            note(site.key, 'restricted products can be enquiry-only (no Buy button)', !own.some((b) => /Buy|Request to order/.test(b)), own.join(' · '));
            await card.getByTestId('ask-first').click(); await page.waitForTimeout(800);
            const dlg = page.getByRole('dialog').first();
            await dlg.getByLabel('Name', { exact: true }).fill('Guest Farmer');
            await dlg.getByLabel('Phone', { exact: true }).fill('+251911777324');
            await dlg.getByLabel('Email', { exact: true }).fill(`ask-${tag}@example.test`);
            await dlg.getByLabel('Your question').fill('Is it for onion thrips? 2 hectares.');
            await dlg.getByRole('button', { name: 'Send question' }).click().catch(() => {});
            await page.waitForTimeout(2000);
            const { rows: [o] } = await pool.query(`SELECT product_type, status, product_title, job_details FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, '"Ask before buying" stored', o ? `${o.product_type} · ${o.status} · ${o.product_title}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
        }

        // Bookings: a farm vet's visit, a soil test.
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
              if (site.key === 'vet') {
                note(site.key, 'visit asks which animals and how many', /Animal|Species|Cattle|Sheep|How many/i.test(txt));
                note(site.key, 'visit asks where the farm is', /Farm (location|address)|Where (is|should)|Kebele|Woreda|Area|Address/i.test(txt));
                note(site.key, 'visit asks what the problem is', /Problem|Symptoms|What('s| is) wrong|What needs doing|Describe/i.test(txt));
              } else {
                note(site.key, 'test asks the crop and field size', /Crop|Hectare|Field size/i.test(txt));
                note(site.key, 'test says how results come back', /Results?|Report/i.test(txt));
              }
              if (AFTER && site.key === 'vet') {
                await dlg.getByLabel('Animals', { exact: true }).selectOption('Cattle').catch(() => {});
                await dlg.getByLabel('How many', { exact: true }).fill('2').catch(() => {});
                await dlg.getByLabel('What is wrong?').fill('Two cows not eating since yesterday').catch(() => {});
                await dlg.getByLabel('Area, kebele or woreda').fill("Ada'a, Kebele 05").catch(() => {});
                await dlg.getByLabel('It is urgent').check().catch(() => {});
              }
              if (AFTER && site.key === 'soil') {
                await dlg.getByLabel('Crop', { exact: true }).fill('Wheat').catch(() => {});
                await dlg.getByLabel('Hectares (optional)').fill('1.5').catch(() => {});
              }
              await page.screenshot({ path: path.join(OUT, `${site.key}-booking-1440.png`) });
              await dlg.getByLabel('Name', { exact: true }).fill('Guest Farmer').catch(() => {});
              await dlg.getByLabel('Phone', { exact: true }).fill('+251911777888').catch(() => {});
              await dlg.getByLabel('Email', { exact: true }).fill(`book-${site.key}-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price, notes, job_details FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, `${site.book.name}: booking stored`, o ? `${o.status} · ${o.total_price}` : 'none', o?.job_details ? JSON.stringify(o.job_details) : '');
            }
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          } else note(site.key, `${site.book.name}: booking button found`, false);
          if (site.key === 'vet') {
            const cta = AFTER ? page.getByTestId('hero-contact').locator('a[href^="tel:"]').first() : page.getByRole('link', { name: 'Call now' }).or(page.getByRole('button', { name: 'Call now' })).first();
            note(site.key, 'hero "Call now" dials the phone', ((await cta.getAttribute('href').catch(() => '')) || '').startsWith('tel:'), (await cta.getAttribute('href').catch(() => '')) || 'not a link');
            const req = AFTER ? page.getByTestId('service-call').first() : page.getByRole('button', { name: /Request/ }).first();
            note(site.key, 'emergency service button', ((await req.textContent().catch(() => '')) || 'none').trim(), AFTER ? (await req.getAttribute('href').catch(() => '')) || '' : '');
          }
        }

        // Quotes: a coffee sample, ploughing by the hectare.
        if (site.quote) {
          const scope = page.getByTestId('quote-request-form').first();
          // Fields only: the owner's description, the service names and placeholders are not questions.
          const txt = (await scope.locator('label, legend').allTextContents().catch(() => [])).join(' · ');
          note(site.key, 'quote form fields', txt);
          note(site.key, 'quote form on the page', /What do you need|Tell us a little more/.test(txt));
          if (site.key === 'coffee') {
            note(site.key, 'quote asks the quantity (kg, bags, containers)', /Quantity|Bags|Container|kg/i.test(txt));
            note(site.key, 'quote asks where it goes (country, port, Incoterm)', /Country|Destination|Port|FOB|CIF|Ship to/i.test(txt));
            note(site.key, 'quote asks which lot', /Lot|Grade/i.test(txt));
          }
          if (site.key === 'machinery') {
            note(site.key, 'quote asks how many hectares', /Hectare|Field size|How big/i.test(txt));
            note(site.key, 'quote asks where the farm is', /Farm (location|address)|Where (is|does)|Kebele|Woreda|Location/i.test(txt));
          }
          await page.screenshot({ path: path.join(OUT, `${site.key}-quote-1440.png`) });
          const fill = async (label, value) => scope.getByLabel(label, { exact: true }).fill(value, { timeout: 2000 }).catch(() => {});
          await scope.getByLabel('What do you need?', { exact: true }).selectOption({ index: 1 }, { timeout: 2000 }).catch(() => {});
          await fill('Tell us a little more', {
            coffee: 'A 300 g sample of the Yirgacheffe G1 washed, to Hamburg. We would buy 1 container (320 bags).',
            machinery: 'Ploughing 4 hectares near Asella before the rains.',
          }[site.key]);
          if (AFTER && site.key === 'coffee') {
            await scope.getByLabel('Lot (optional)', { exact: true }).selectOption({ index: 1 }, { timeout: 2000 }).catch(() => {});
            await fill('Quantity', '320');
            await scope.getByLabel('Unit', { exact: true }).selectOption('bag (60 kg)').catch(() => {});
            await fill('Country it goes to', 'Germany');
            await fill('Port (optional)', 'Hamburg');
            await scope.getByLabel('Terms (optional)', { exact: true }).selectOption('FOB').catch(() => {});
          }
          if (AFTER && site.key === 'machinery') {
            await fill('Hectares', '4');
            await fill('Crop (optional)', 'Wheat');
            await fill('Where: area, kebele or woreda', 'Asella, Kebele 02');
          }
          await fill('Name', 'Guest Buyer');
          await fill('Phone', '+251911777889');
          await fill('Email', `quote-${site.key}-${tag}@example.test`);
          await scope.getByRole('button', { name: 'Send request' }).click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(2000);
          const { rows: [q] } = await pool.query(`SELECT status, product_type, product_title, notes, budget_text, job_details FROM orders WHERE seller_id=$1 AND product_type<>'room' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          note(site.key, 'quote request stored', q ? `${q.product_type} · ${q.status} · ${q.product_title}` : 'none', q?.job_details ? JSON.stringify(q.job_details) : (q?.notes || ''));
        }

        // Tractor hire by the day.
        if (site.machine) {
          const btn = page.getByRole('button', { name: 'Check dates' }).first();
          if (await btn.count()) {
            await btn.click();
            const dlg = page.getByRole('dialog').first();
            const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);
            await dlg.locator('#booking-in').fill(ymd(6));
            await dlg.locator('#booking-out').fill(ymd(8));
            await page.waitForTimeout(1500);
            note(site.key, 'tractor hire price before booking', (await dlg.getByTestId('booking-summary').textContent().catch(() => '')) || 'none');
            note(site.key, 'hire asks where the farm is', (await dlg.locator('#booking-site').count()) > 0 || /Where is the (farm|site)/i.test((await dlg.textContent()) || ''));
            await page.screenshot({ path: path.join(OUT, 'machinery-hire-1440.png') });
            await page.keyboard.press('Escape');
          } else note(site.key, 'hire button found', false);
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
  for (const id of process.env.AGRI_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
