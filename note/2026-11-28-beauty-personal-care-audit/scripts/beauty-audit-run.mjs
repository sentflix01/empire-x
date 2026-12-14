/**
 * Beauty & Personal Care audit run (note/2026-11-28-beauty-personal-care-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on three types' Starter sample and records
 *      generic or invented content.
 *   B. From-scratch path: publishes a site per subcategory in the section
 *      order real sites use, visits it as a signed-out guest at 1440 and 375 px.
 *   C. Booking: opens the booking as a guest and records whether a stylist can
 *      be chosen and whether a deposit is shown; looks for gift cards.
 * With BEAUTY_AFTER=1 the owner also adds two stylists, a service with a
 * deposit and a gift card through the owner API; the guest books a named
 * stylist, the owner confirms the deposit, a gift card is bought, confirmed
 * (code issued) and partly redeemed.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   BEAUTY_CHROMIUM=/opt/pw-browsers/chromium node note/2026-11-28-beauty-personal-care-audit/scripts/beauty-audit-run.mjs <out-dir>
 * BEAUTY_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-11-28-beauty-personal-care-audit/evidence/run');
const AFTER = !!process.env.BEAUTY_AFTER;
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
    [`bp-${label}-${tag}@example.test`, hash, `BP ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `BP ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'service','Beauty & Personal Care',$3,$4,'public','+251911000300','hello@example.test','Bole, Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','BP Audit','0911000300')`, [b.id]);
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

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: day !== 'Sunday', from: '09:00', to: '19:00' }));
const rules = () => week.flatMap((d, i) => (d.open ? [{ weekday: (i + 1) % 7, from: d.from, to: d.to }] : []));
const contact = (n) => ({ type: 'contact', phone: `+25191100030${n}`, email: 'hello@example.test', whatsapp: `+25191100030${n}`, location: 'Bole, Addis Ababa' });
const booking = (title, btn) => ({ type: 'booking', bookingTitle: title, bookingDesc: 'Pick a time and a stylist.', bookingBtn: btn });

/** One type per subcategory (Hair twice: salon and barber); order follows real sites (research §4). */
const SITES = [
  { key: 'salon', type: 'Hair Salon', sub: 'hair-barber', ref: 'TONI&GUY, Drybar', service: ['Box braids', 180, 1500, 300], stylists: ['Hana', 'Meron'],
    sections: () => [
      { type: 'hero', title: 'Hana Hair Studio', subtitle: 'Braids, natural hair and blow-dry in Bole', cta: 'Book now', heroBg: '#9d174d', heroBg2: '#db2777' },
      { type: 'services', servTitle: 'Menu', services: [{ name: 'Box braids', desc: '3 hours', price: 'From 1,500 ETB' }, { name: 'Wash & blow-dry', desc: '45 minutes', price: 'From 400 ETB' }] },
      booking('Book a stylist', 'Book a time'),
      { type: 'team', teamTitle: 'Our stylists', members: [{ name: 'Hana', role: 'Braids' }, { name: 'Meron', role: 'Colour' }] },
      { type: 'gallery', galleryTitle: 'Our work', galleryImages: [] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(1)] },
  { key: 'barber', type: "Men's Salon", sub: 'hair-barber', ref: "Floyd's 99, Sport Clips", service: ['Haircut & fade', 40, 350, null], stylists: ['Dawit', 'Kidus'],
    sections: () => [
      { type: 'hero', title: 'Sharp Cuts Barbershop', subtitle: 'Fades, beard trims and hot towel shaves', cta: 'Book a cut', heroBg: '#111827', heroBg2: '#374151' },
      { type: 'pricing', pricingTitle: 'Prices', plans: [{ name: 'Haircut & fade', price: '350 ETB', period: '', features: '40 minutes' }] },
      booking('Book your barber', 'Book a time'),
      { type: 'team', teamTitle: 'Barbers', members: [{ name: 'Dawit', role: 'Barber' }] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(2)] },
  { key: 'nails', type: 'Nail Studio', sub: 'skin-nails-makeup', ref: 'Olive & June, Paintbox', service: ['Gel manicure', 60, 900, 200], stylists: ['Selam', 'Ruth'],
    sections: () => [
      { type: 'hero', title: 'Polish Nail Studio', subtitle: 'Gel, acrylic and nail art', cta: 'Book nails', heroBg: '#be185d', heroBg2: '#f472b6' },
      { type: 'services', servTitle: 'Nails', services: [{ name: 'Gel manicure', desc: '60 minutes', price: 'From 900 ETB' }] },
      booking('Book your nails', 'Book a time'),
      { type: 'gallery', galleryTitle: 'Nail art', galleryImages: [] }, contact(3)] },
  { key: 'spa', type: 'Massage Therapy', sub: 'body-wellness', ref: 'Massage Envy, Hand & Stone', service: ['Deep-tissue massage (60 min)', 60, 1800, 400], stylists: ['Tsion', 'Abel'],
    sections: () => [
      { type: 'hero', title: 'Calm Massage Studio', subtitle: 'Massage by the hour in Kazanchis', cta: 'Book a massage', heroBg: '#065f46', heroBg2: '#10b981' },
      { type: 'pricing', pricingTitle: 'Massage menu', plans: [{ name: 'Deep tissue', price: '1,800 ETB', period: '60 min', features: 'Oil included' }] },
      booking('Book a massage', 'Book a time'),
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(4)] },
  { key: 'perfume', type: 'Perfume Shop', sub: 'beauty-products', ref: 'Jo Malone, Le Labo', service: null, stylists: [],
    sections: () => [
      { type: 'hero', title: 'Oud & Musk Perfumes', subtitle: 'Perfume, oils and gift sets', cta: 'Shop now', heroBg: '#78350f', heroBg2: '#b45309' },
      { type: 'items', itemsTitle: 'Perfumes', items: [{ name: 'Oud oil 12 ml', desc: 'Long-lasting oil', price: '1,200 ETB' }] },
      { type: 'delivery', deliveryTitle: 'Delivery', deliveryZones: [{ zone: 'Addis Ababa', fee: '100 ETB', time: 'Same day' }] }, contact(5)] },
];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.BEAUTY_CHROMIUM ? { executablePath: process.env.BEAUTY_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Salon ${tag}`, 'Hair Salon', 'hair-barber');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Hair Salon', 'Nail Studio', 'Weight Loss']) {
      const q = new URLSearchParams({ step: '3', category: 'Beauty & Personal Care', template: t, sample: 'starter' });
      await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      const body = (await page.locator('body').textContent()) || '';
      note(`template:${t}`, 'Starter shows generic "Starter Offer / Best Value / Premium Package"', body.includes('Starter Offer') && body.includes('Premium Package'));
      note(`template:${t}`, 'Starter shows invented "500+ customers served"', /500\+/.test(body));
      note(`template:${t}`, 'Starter offers "Delivery" / "After-Sales Support" as services', /After-Sales Support/.test(body));
      await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch, visited and booked as a guest.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    let serviceId = null;
    let giftOfferId = null;
    const staff = [];
    if (AFTER && site.service) {
      const [name, minutes, price, deposit] = site.service;
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name, duration_minutes: minutes, price, deposit_amount: deposit });
      note(site.key, 'owner adds a bookable service (deposit ' + (deposit ?? 'none') + ')', svc.status, JSON.stringify(svc.body).slice(0, 160));
      serviceId = svc.body?.service?.id ?? null;
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { parallel: 1, rules: rules() });
      note(site.key, 'owner sets booking hours', hours.status);
      for (const display_name of site.stylists) {
        const s = await api(owner, 'POST', `/api/businesses/${bizId}/staff`, { display_name, service_ids: serviceId ? [serviceId] : [], rules: rules() });
        if (s.body?.staff?.id) staff.push(s.body.staff);
      }
      note(site.key, 'owner adds stylists', staff.length, staff.map((s) => s.display_name).join(', '));
      const gift = await api(owner, 'POST', `/api/businesses/${bizId}/gift-offers`, { kind: 'gift_card', name: 'Gift card 1,000 ETB', price: 1000, value: 1000, valid_days: 365 });
      note(site.key, 'owner adds a gift card', gift.status);
      giftOfferId = gift.body?.offer?.id ?? null;
    }
    const sections = site.sections();
    if (AFTER && giftOfferId) sections.splice(sections.length - 1, 0, { type: 'gift_cards', giftTitle: 'Gift cards' });
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    const created = await api(owner, 'POST', '/api/showrooms', { title, category: 'Beauty & Personal Care', business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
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
      await page.waitForTimeout(1200);
      if (width === 1440) {
        note(site.key, 'page loads', res?.status());
        const ld = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => e.textContent));
        const biz = ld.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean).find((j) => j.name) || {};
        note(site.key, 'search data type', biz['@type'] || 'none');
        note(site.key, 'gift cards offered on the site', (await page.getByText(/gift card/i).count()) > 0);
        const bookBtn = page.getByRole('button', { name: /Book a time/ }).first();
        if (site.service) note(site.key, 'booking button present', (await bookBtn.count()) > 0);
        if (site.service && await bookBtn.count()) {
          await bookBtn.click();
          await page.waitForTimeout(1500);
          const dlg = page.getByRole('dialog').first();
          const txt = (await dlg.textContent().catch(() => '')) || '';
          // The request dialog is not always the first dialog: read the whole page for the sign-in wall.
          note(site.key, 'guest must sign in to book', /sign in to (continue|send)/i.test((await page.locator('body').textContent()) || ''));
          note(site.key, 'visitor can choose a stylist', (await dlg.getByTestId('staff-choice').count()) > 0 || /stylist|anyone available/i.test(txt));
          await page.screenshot({ path: path.join(OUT, `${site.key}-book-1440.png`) });
          if (AFTER && serviceId && staff.length) {
            const pick = dlg.getByTestId('staff-choice').filter({ hasText: staff[0].display_name });
            if (await pick.count()) await pick.first().click();
            await page.waitForTimeout(800);
            for (let d = 1; d < 5 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click();
              await page.waitForTimeout(800);
            }
            const slot = dlg.locator('[data-testid="slot-list"] button:not([disabled])').first();
            note(site.key, 'free times listed for the chosen stylist', await slot.count());
            if (await slot.count()) {
              await slot.click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              note(site.key, 'deposit shown before booking', /deposit/i.test((await dlg.textContent()) || ''), site.service[3] ? `${site.service[3]} ETB expected` : 'no deposit expected');
              await dlg.getByLabel('Name').fill('Guest Client').catch(() => {});
              await dlg.getByLabel('Phone').fill('+251911444555').catch(() => {});
              await dlg.getByLabel('Email').fill(`client-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book this time/ }).click().catch(() => {});
              const booked = await visible(dlg.getByText(/Booked/), 10000);
              note(site.key, 'guest booking placed with a stylist', booked);
              await page.screenshot({ path: path.join(OUT, `${site.key}-booked-1440.png`) });
              if (booked) {
                const { rows: [o] } = await pool.query(`SELECT o.id, o.status, o.deposit_amount, s.display_name FROM orders o LEFT JOIN appointment_staff s ON s.id=o.staff_id WHERE o.seller_id=$1 AND o.product_type='appointment' ORDER BY o.created_at DESC LIMIT 1`, [owner.id]);
                note(site.key, 'booking stored with stylist', o?.display_name ?? 'none');
                note(site.key, 'booking status (deposit → awaiting_payment, none → confirmed, paid at the visit)', o?.status, `deposit ${o?.deposit_amount ?? 'none'}`);
                if (o?.status === 'awaiting_payment') {
                  const conf = await api(owner, 'POST', `/api/direct-orders/${o.id}/confirm-payment`);
                  note(site.key, 'owner confirms the deposit', conf.status);
                }
              }
            }
          }
          await page.keyboard.press('Escape');
        }
        if (AFTER && giftOfferId) {
          // The guest buys through the site's gift section.
          const buyBtn = page.getByTestId('buy-gift').first();
          note(site.key, 'gift card offered with a Buy button', await visible(buyBtn, 8000));
          if (await buyBtn.count()) {
            await buyBtn.scrollIntoViewIfNeeded();
            await buyBtn.click();
            const gdlg = page.getByRole('dialog').first();
            await gdlg.getByLabel('Name').fill('Gift Buyer');
            await gdlg.getByLabel('Phone').fill('+251911555666');
            await gdlg.getByLabel('Email').fill(`gift-${tag}@example.test`);
            await gdlg.getByLabel('For (optional)').fill('Friend');
            await gdlg.getByRole('button', { name: 'Order and pay the business' }).click();
            note(site.key, 'guest orders a gift card', await visible(gdlg.getByRole('link', { name: 'Open my order' }), 10000));
            await page.screenshot({ path: path.join(OUT, `${site.key}-gift-1440.png`) });
            await page.keyboard.press('Escape');
          }
          const { rows: [go] } = await pool.query(`SELECT id FROM orders WHERE seller_id=$1 AND product_type='gift' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
          if (go) {
            const conf = await api(owner, 'POST', `/api/direct-orders/${go.id}/confirm-payment`);
            const { rows: [g] } = await pool.query('SELECT id, code_last4, balance FROM gift_codes WHERE order_id=$1', [go.id]);
            note(site.key, 'gift code issued when the owner confirms payment', !!g, `confirm ${conf.status} ${conf.body?.gift_code_issued}`);
            if (g) {
              // The code itself is only emailed (the local mailer logs no body): give this local test code a known value,
              // standing in for the buyer reading the email.
              const pick = (n) => Array.from(crypto.randomBytes(n), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
              const code = `TEST-${pick(4)}-${pick(4)}`;
              const hash = crypto.createHash('sha256').update(`gift:${code.replace(/[^A-Z0-9]/g, '')}`).digest('hex');
              await pool.query('UPDATE gift_codes SET code_hash=$2 WHERE id=$1', [g.id, hash]);
              const use = await api(owner, 'POST', `/api/businesses/${bizId}/gift-codes/redeem`, { code, amount: 400 });
              note(site.key, 'owner redeems 400 ETB of the gift card', use.status, `balance left ${use.body?.code?.balance}`);
              const over = await api(owner, 'POST', `/api/businesses/${bizId}/gift-codes/redeem`, { code, amount: 700 });
              note(site.key, 'taking more than is left is refused', over.status, over.body?.error ?? '');
            }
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
  for (const id of process.env.BEAUTY_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
