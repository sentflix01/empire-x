/**
 * Business & Commerce audit run (note/2026-11-27-business-commerce-audit/REPORT.md).
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners, businesses,
 * products and payment accounts, then for one type per subcategory:
 *
 *   A. Template path: opens Showroom Studio on the type's Starter sample as the
 *      owner and records the sample text the owner starts from.
 *   B. From-scratch path: publishes a site built from builder sections in the
 *      order real stores of that type use (see REPORT.md, "How real stores are
 *      built"), then visits it as a signed-out guest at 1440 and 375 px.
 *   C. Selling: opens Buy on a product and records which checkout controls
 *      exist (quantity, variant, coupon, delivery choice, delivery fee), then
 *      places a guest order; checks the cart's checkout and the search data.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node ../note/2026-11-27-business-commerce-audit/scripts/bc-audit-run.mjs <out-dir>
 * Writes results.json and screenshots to <out-dir>. Exit code is always 0:
 * "missing feature" checks are findings, not failures of the run.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-11-27-business-commerce-audit/evidence/run');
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
    [`bc-${label}-${tag}@example.test`, hash, `BC ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `BC ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'shop','Business & Commerce',$3,$4,'public','+251911000100','shop@example.test','Bole Road, Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','BC Audit Shop','0911000100')`, [b.id]);
  // After-run setup (migrate104): the owner's coupon and delivery areas, as an owner would add them.
  if (process.env.BC_AFTER) {
    await pool.query(`INSERT INTO coupons (seller_id, code, discount_type, discount_value) VALUES ($1,'NEW15','percentage',15) ON CONFLICT DO NOTHING`, [ownerId]);
    await pool.query(`INSERT INTO business_delivery_zones (business_id, name, fee, eta_text, sort_order) VALUES ($1,'Bole',80,'1–2 hours',0), ($1,'Other areas',150,'Same day',1)`, [b.id]);
  }
  return b.id;
}
async function makeProduct(ownerId, businessId, title, price, category) {
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category, images)
     VALUES ($1,$2,$3,$4,'ETB',25,'active',$5,$6) RETURNING id`,
    [ownerId, businessId, title, price, category, JSON.stringify([`https://picsum.photos/seed/bc-${encodeURIComponent(title)}/600/600`])]);
  return p.id;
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

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: day !== 'Sunday', from: '08:30', to: '20:00' }));
const contact = (n) => ({ type: 'contact', phone: `+25191100010${n}`, email: 'shop@example.test', whatsapp: `+25191100010${n}`, location: 'Bole Road, Addis Ababa', hours: 'Mon–Sat 8:30–20:00' });

/** One type per subcategory; section order follows the real-store pattern in REPORT.md. */
const SITES = [
  { key: 'fashion', type: 'Fashion & Clothing Store', sub: 'fashion-lifestyle', ref: 'Zara, Uniqlo', products: [['Hand-woven cotton dress', 2400, 'Women'], ['Linen shirt', 1900, 'Men'], ['Netela scarf', 850, 'Accessories']],
    sections: (p) => [
      { type: 'hero', title: 'Habesha Threads', subtitle: 'New season: hand-woven clothing made in Addis Ababa', cta: 'Shop the collection', heroBg: '#111827', heroBg2: '#7c3aed' },
      { type: 'offer', offerTitle: '15% off new arrivals this week', offerDesc: 'Use code NEW15 at checkout', offerBtn: 'Shop now' },
      { type: 'items', itemsTitle: 'New arrivals', items: [
        { name: 'Hand-woven cotton dress', desc: 'Sizes S–XL, three colours', price: '2,400 ETB', product_id: p[0] },
        { name: 'Linen shirt', desc: 'Sizes S–XXL', price: '1,900 ETB', product_id: p[1] },
        { name: 'Netela scarf', desc: 'One size', price: '850 ETB', product_id: p[2] }] },
      { type: 'features', featTitle: 'Why shop with us', features: [{ name: 'Free returns', desc: '14 days, unworn' }, { name: 'Made locally', desc: 'Weavers in Addis' }] },
      { type: 'delivery', deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Addis Ababa', fee: '100 ETB', time: '1–2 days' }, { zone: 'Other cities', fee: '300 ETB', time: '3–5 days' }] },
      { type: 'payment_info', payTitle: 'How to pay' },
      { type: 'faq', faqTitle: 'Sizing and returns', faqs: [{ question: 'How do I find my size?', answer: 'Our sizes follow EU sizing. Message us your measurements.' }] },
      contact(1), { type: 'social', instagram: 'https://instagram.com/example', telegram: 'https://t.me/example' }] },
  { key: 'electronics', type: 'Electronics & Appliances', sub: 'home-tech-hobbies', ref: 'Best Buy, Currys', products: [['Smartphone 128 GB', 18500, 'Phones'], ['43" LED TV', 32000, 'TV'], ['Blender 1.5 L', 4200, 'Kitchen']],
    sections: () => [
      { type: 'hero', title: 'Desta Electronics', subtitle: 'Genuine phones, TVs and appliances with warranty', cta: 'Shop deals', heroBg: '#1e3a8a', heroBg2: '#0ea5e9' },
      { type: 'offer', offerTitle: 'Holiday deals on TVs', offerBtn: 'See deals' },
      { type: 'inventory_catalog', catalogTitle: 'All products', showStock: true },
      { type: 'brands', brandsTitle: 'Brands we carry', brands: [{ name: 'Samsung', note: 'Authorised dealer' }, { name: 'LG' }] },
      { type: 'features', featTitle: 'Why buy here', features: [{ name: '1-year warranty', desc: 'On every product' }, { name: 'Installation', desc: 'TV wall mounting available' }] },
      { type: 'delivery', deliveryTitle: 'Delivery & installation', deliveryZones: [{ zone: 'Addis Ababa', fee: '200 ETB', time: 'Same day' }] },
      { type: 'payment_info', payTitle: 'How to pay' },
      { type: 'hours', hoursTitle: 'Store hours', openingHours: week },
      { type: 'map', mapTitle: 'Visit our store', address: 'Bole Road, Addis Ababa' }, contact(2)] },
  { key: 'supermarket', type: 'Supermarket & Grocery', sub: 'daily-essentials', ref: 'Tesco, Whole Foods', products: [['Teff flour 5 kg', 950, 'Pantry'], ['Cooking oil 3 L', 780, 'Pantry'], ['Fresh milk 1 L', 95, 'Dairy']],
    sections: () => [
      { type: 'hero', title: 'Eden Supermarket', subtitle: 'Groceries delivered in Addis Ababa in under 2 hours', cta: 'Start shopping', heroBg: '#166534', heroBg2: '#65a30d' },
      { type: 'offer', offerTitle: 'Free delivery over 2,000 ETB', offerBtn: 'Shop now' },
      { type: 'inventory_catalog', catalogTitle: 'Shop by aisle', showStock: true },
      { type: 'delivery', deliveryTitle: 'Delivery slots', deliveryZones: [{ zone: 'Bole, Kazanchis', fee: '80 ETB', time: '1–2 hours' }, { zone: 'Rest of Addis', fee: '150 ETB', time: 'Same day' }], deliveryNote: 'Free over 2,000 ETB' },
      { type: 'payment_info', payTitle: 'Pay with telebirr or bank' },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(3)] },
  { key: 'autoparts', type: 'Auto Parts & Garage', sub: 'auto-hardware', ref: 'AutoZone, Halfords', products: [['Brake pads (Toyota Corolla)', 3200, 'Brakes'], ['Engine oil 5W-30 4 L', 2600, 'Oil'], ['Car battery 70Ah', 9800, 'Electrical']],
    sections: () => [
      { type: 'hero', title: 'Abebe Auto Parts & Garage', subtitle: 'Genuine parts and same-day fitting', cta: 'Find your part', heroBg: '#7f1d1d', heroBg2: '#ea580c' },
      { type: 'inventory_catalog', catalogTitle: 'Popular parts', showStock: true },
      { type: 'services', servTitle: 'Garage services', services: [{ name: 'Oil change', desc: 'Oil and filter, 30 minutes', price: '1,200 ETB' }, { name: 'Brake service', desc: 'Pads fitted and checked', price: 'From 1,500 ETB' }] },
      { type: 'booking', bookTitle: 'Book a service', bookDesc: 'Choose a service and tell us your car model.' },
      { type: 'brands', brandsTitle: 'Brands', brands: [{ name: 'Bosch' }, { name: 'Toyota Genuine Parts' }] },
      { type: 'hours', hoursTitle: 'Garage hours', openingHours: week },
      { type: 'map', mapTitle: 'Find the garage', address: 'Bole Road, Addis Ababa' }, contact(4)] },
  { key: 'realestate', type: 'Real Estate Agency', sub: 'trade-b2b-property', ref: "Sotheby's Realty, Knight Frank", products: [['3-bedroom apartment, Bole', 9500000, 'For sale'], ['Office space 120 m², Kazanchis', 85000, 'For rent']],
    sections: () => [
      { type: 'hero', title: 'Sheba Homes', subtitle: 'Apartments, villas and offices in Addis Ababa', cta: 'See listings', heroBg: '#0f172a', heroBg2: '#b45309' },
      { type: 'inventory_catalog', catalogTitle: 'Featured listings' },
      { type: 'stats', statsTitle: 'Our numbers', stats: [{ value: '250+', label: 'Homes sold' }, { value: '12', label: 'Years' }] },
      { type: 'team', teamTitle: 'Our agents', members: [{ name: 'Hanna T.', role: 'Senior agent' }] },
      { type: 'booking', bookTitle: 'Book a viewing', bookDesc: 'Pick a property and we will call you.' },
      { type: 'certifications', certsTitle: 'Licensed agency', certs: [{ name: 'Real estate broker licence', issuer: 'Ministry of Trade', year: '2024' }] },
      { type: 'faq', faqTitle: 'Buying and renting', faqs: [{ question: 'Do you help with bank loans?', answer: 'Yes, we work with three banks.' }] }, contact(5)] },
];

/** Which selling controls the open Buy dialog offers. */
async function inspectBuyDialog(page) {
  const d = page.getByRole('dialog').first();
  const txt = (await d.textContent().catch(() => '')) || '';
  return {
    quantity: (await d.getByLabel('Quantity').count()) > 0,
    variantPicker: (await d.locator('select, [role="radiogroup"]').count()) > 0 || /\b(size|colou?r)\b/i.test(txt),
    couponField: /coupon|promo|discount code/i.test(txt),
    deliveryChoice: /pick ?up|delivery method|delivery option/i.test(txt),
    deliveryFeeShown: /delivery fee|shipping|Delivery \([^)]+\)\s*[\d,]+/i.test(txt), // the checkout shows "Delivery (Bole) 80 ETB"
    addressField: (await d.getByLabel(/Delivery address/).count()) > 0,
  };
}

const cleanup = [];
let browser;
try {
  const owner = await makeUser('owner'); cleanup.push(owner.id);
  const buyer = await makeUser('buyer'); cleanup.push(buyer.id);
  browser = await chromium.launch(process.env.BC_CHROMIUM ? { executablePath: process.env.BC_CHROMIUM } : {});

  // A. Template path: what the owner starts from in Studio.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Shop ${tag}`, 'Pharmacy & Drugstore', 'daily-essentials');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Pharmacy & Drugstore', 'Real Estate Agency', 'Gas Station']) {
      const q = new URLSearchParams({ step: '3', category: 'Business & Commerce', template: t, sample: 'starter' });
      await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      const body = (await page.locator('body').textContent()) || '';
      note(`template:${t}`, 'Starter sample shows "<type> Standard / Premium / Bulk Order" products', body.includes(`${t} Standard`) && body.includes('Bulk Order'), body.match(/[^.]{0,40}Standard[^.]{0,40}/)?.[0] || '');
      const items = { 'Pharmacy & Drugstore': 'Paracetamol 500 mg', 'Real Estate Agency': '3-bedroom apartment, Bole', 'Gas Station': 'Benzine' }[t];
      note(`template:${t}`, 'Starter sample shows type-specific items', body.includes(items), items);
      await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
    }
    await ctx.close();
  }

  // B + C. From-scratch sites and selling.
  for (const site of SITES) {
    const siteOwner = await makeUser(site.key); cleanup.push(siteOwner.id);
    const bizId = await makeBusiness(siteOwner.id, `${site.type} ${tag}`, site.type, site.sub);
    const pids = [];
    for (const [title, price, cat] of site.products) pids.push(await makeProduct(siteOwner.id, bizId, title, price, cat));
    let variantId = null;
    if (process.env.BC_AFTER && site.key === 'fashion') {
      const { rows } = await pool.query(`INSERT INTO product_variants (product_id, name, value, stock) VALUES ($1,'Size','S',5), ($1,'Size','M',5), ($1,'Size','L',0) RETURNING id, value`, [pids[0]]);
      variantId = rows.find((r) => r.value === 'M').id;
    }
    const zoneId = process.env.BC_AFTER ? (await pool.query(`SELECT id FROM business_delivery_zones WHERE business_id=$1 AND name='Bole'`, [bizId])).rows[0]?.id : null;
    const title = `${site.sections(pids)[0].title} ${tag}`;
    const sections = site.sections(pids).map((s, i) => (i === 0 ? { ...s, title } : s));
    const created = await api(siteOwner, 'POST', '/api/showrooms', { title, category: 'Business & Commerce', business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
    note(site.key, 'site publishes from builder sections', created.status === 201, `${created.status} ${created.body.error || ''}`);
    if (created.status !== 201) continue;
    const slug = created.body.slug;

    for (const width of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(`${WEB}/showroom/${slug}`, { waitUntil: 'networkidle' });
      const guest = page.getByText('Continue as guest');
      if (await visible(guest, 3000)) await guest.click();
      await page.waitForTimeout(1200);
      if (width === 1440) {
        note(site.key, 'page loads', res?.status(), '');
        const ld = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => e.textContent));
        const parsed = ld.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
        const biz = parsed.find((j) => /Business|Store|Agent/.test(String(j['@type']))) || {};
        note(site.key, 'search data type', biz['@type'] || 'none', JSON.stringify(biz).slice(0, 300));
        note(site.key, 'search data has address / phone / hours', { address: Boolean(biz.address), telephone: Boolean(biz.telephone), openingHours: Boolean(biz.openingHoursSpecification || biz.openingHours) });
        const productCards = await page.getByText(site.products[0][0]).count();
        note(site.key, 'real products shown on the site', productCards > 0, productCards);
        const buy = page.getByRole('button', { name: /^(Buy Now|Buy|Order)$/ }).first();
        note(site.key, 'Buy button on products', (await buy.count()) > 0);
        if (await buy.count()) {
          await buy.click();
          if (await visible(page.getByRole('dialog'), 5000)) {
            await page.getByText('Loading payment details').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
            await page.waitForTimeout(500);
            if (process.env.BC_AFTER) {
              const dlg = page.getByRole('dialog').first();
              const firstOption = dlg.locator('[role="radiogroup"] [role="radio"]:not([disabled])').first();
              if (await firstOption.count()) await firstOption.click();
              const bole = dlg.getByRole('radio', { name: /Delivery: Bole/ });
              if (await bole.count()) await bole.click();
              await dlg.getByTestId('checkout-price').waitFor({ timeout: 10000 }).catch(() => {});
              note(site.key, 'full price shown before ordering', await dlg.getByTestId('checkout-price').textContent().catch(() => 'none'));
            }
            note(site.key, 'checkout controls', await inspectBuyDialog(page));
            await page.screenshot({ path: path.join(OUT, `${site.key}-buy-1440.png`) });
            await page.keyboard.press('Escape');
          }
        }
        note(site.key, 'delivery section fee reaches checkout', 'see checkout controls.deliveryFeeShown', '');
        note(site.key, 'page errors', errors.length, errors.join(' | '));
      } else {
        const sw = await page.evaluate(() => document.documentElement.scrollWidth);
        note(site.key, 'no sideways scroll at 375 px', sw <= 375, `scrollWidth ${sw}`);
      }
      await page.screenshot({ path: path.join(OUT, `${site.key}-${width}.png`), fullPage: true });
      await ctx.close();
    }

    // Guest order through the API the dialog uses, then the seller confirms.
    const extra = process.env.BC_AFTER ? { variant_id: variantId ?? undefined, delivery_method: 'delivery', delivery_zone_id: zoneId } : {};
    const order = await api(null, 'POST', '/api/direct-orders', { product_id: pids[0], quantity: 2, ...extra, buyer_name: 'Guest Buyer', buyer_phone: '+251911222333', buyer_email: `guest-${tag}@example.test`, delivery_address: 'Bole, Addis Ababa' });
    note(site.key, 'guest order created (awaiting payment)', order.status === 201 ? order.body.order?.status || order.body.status : order.status, JSON.stringify(order.body).slice(0, 200));
    note(site.key, 'order total includes a delivery fee', order.status === 201 && Number(order.body.order?.total_price ?? order.body.total_price) > site.products[0][1] * 2, `total ${order.body.order?.total_price ?? order.body.total_price}`);
    const coupon = await api(null, 'POST', '/api/direct-orders', { product_id: pids[0], quantity: 1, coupon_code: 'NEW15', ...(variantId ? { variant_id: variantId } : {}), ...(process.env.BC_AFTER ? { delivery_method: 'pickup' } : {}), buyer_name: 'Guest Buyer', buyer_phone: '+251911222333', buyer_email: `guest2-${tag}@example.test` });
    note(site.key, 'coupon code changes the total', coupon.status === 201 && Number(coupon.body.order?.total_price ?? coupon.body.total_price) < site.products[0][1], `total ${coupon.body.order?.total_price ?? coupon.body.total_price}`);
  }

  // Catalogue scope: one owner with two businesses.
  {
    const bizA = await makeBusiness(owner.id, `Owner shop A ${tag}`, 'Electronics & Appliances', 'home-tech-hobbies');
    const bizB = await makeBusiness(owner.id, `Owner shop B ${tag}`, 'Pharmacy & Drugstore', 'daily-essentials');
    await makeProduct(owner.id, bizA, 'Laptop 14 inch', 45000, 'Computers');
    await makeProduct(owner.id, bizB, 'Paracetamol 500 mg', 60, 'Medicine');
    const created = await api(owner, 'POST', '/api/showrooms', { title: `Owner shop A ${tag}`, category: 'Business & Commerce', business_id: bizA, status: 'published',
      sections: JSON.stringify([{ type: 'hero', title: `Owner shop A ${tag}`, subtitle: 'Laptops' }, { type: 'inventory_catalog', catalogTitle: 'Products' }, contact(6)]) });
    if (created.status === 201) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(`${WEB}/showroom/${created.body.slug}`, { waitUntil: 'networkidle' });
      const guest = page.getByText('Continue as guest');
      if (await visible(guest, 3000)) await guest.click();
      await page.waitForTimeout(1500);
      note('catalogue-scope', "electronics site shows the owner's pharmacy product", (await page.getByText('Paracetamol 500 mg').count()) > 0);
      await page.screenshot({ path: path.join(OUT, 'catalogue-scope-1440.png'), fullPage: true });
      await ctx.close();
    } else note('catalogue-scope', 'site publishes', false, created.status);
  }

  // Cart: two products from one seller.
  {
    const { rows } = await pool.query(`SELECT id FROM products WHERE seller_id=$1 ORDER BY created_at LIMIT 2`, [owner.id]);
    note('cart', 'products added', rows.length);
    for (const r of rows) { const a = await api(buyer, 'POST', '/api/cart/add', { product_id: r.id, quantity: 1 }); note('cart', 'add to cart', a.status); }
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(buyer.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    await page.goto(`${WEB}/cart`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const body = (await page.locator('main').textContent().catch(() => '')) || '';
    const perItem = await page.getByRole('button', { name: /^(Buy|Buy now|Checkout)$/i }).count();
    note('cart', 'cart checks out items one at a time', perItem >= 2 || /one at a time/i.test(body), `${perItem} per-item buttons`);
    const shopCheckout = page.getByRole('button', { name: /Check out these \d+ items/ });
    // Offered only for a shop with 2+ items; items from different shops correctly get one checkout each.
    note('cart', 'one checkout for a shop with several items', (await shopCheckout.count()) > 0, 'scripts/cart-shop-check.mjs checks the one-shop case');
    if (await shopCheckout.count()) {
      await shopCheckout.first().click();
      const dlg = page.getByRole('dialog').first();
      await dlg.getByTestId('checkout-price').waitFor({ timeout: 15000 }).catch(() => {});
      note('cart', 'shop checkout shows all items and the total', await dlg.textContent().catch(() => ''));
      await page.screenshot({ path: path.join(OUT, 'cart-shop-checkout-1440.png') });
      await page.keyboard.press('Escape');
    }
    await page.screenshot({ path: path.join(OUT, 'cart-two-items-1440.png'), fullPage: true });
    await ctx.close();
  }

  // Sitemap: are business profile pages listed?
  {
    const xml = await (await fetch(`${WEB}/sitemap.xml`)).text().catch(() => '');
    note('seo', 'sitemap lists /showroom/ pages', /\/showroom\//.test(xml));
    note('seo', 'sitemap lists /profile/ business pages', /\/profile\//.test(xml));
  }
  await browser.close();
} catch (err) {
  note('run', 'run crashed', false, err?.stack || err);
} finally {
  await browser?.close().catch(() => {});
  for (const id of cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
