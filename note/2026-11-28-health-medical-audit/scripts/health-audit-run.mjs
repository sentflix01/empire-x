/**
 * Health & Medical audit run (note/2026-11-28-health-medical-audit/REPORT.md).
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then for five types:
 *   A. Template path: opens Studio on the type's Starter sample and records
 *      the sample items the owner starts from.
 *   B. From-scratch path: publishes a site in the section order real sites of
 *      that type use, visits it as a signed-out guest at 1440 and 375 px.
 *   C. Booking: taps the booking button as a guest and records what happens
 *      (sign-in wall? a date and time picker? a free-slot list?).
 * With HEALTH_AFTER=1 it also sets up services and opening hours through the
 * new owner routes and books a real slot as a guest.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   HEALTH_CHROMIUM=/opt/pw-browsers/chromium node ../note/2026-11-28-health-medical-audit/scripts/health-audit-run.mjs <out-dir>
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
const OUT = process.argv[2] || path.join(root, 'note/2026-11-28-health-medical-audit/evidence/run');
const AFTER = !!process.env.HEALTH_AFTER;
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
    [`hm-${label}-${tag}@example.test`, hash, `HM ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `HM ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'health','Health & Medical',$3,$4,'public','+251911000200','care@example.test','Kazanchis, Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','HM Audit','0911000200')`, [b.id]);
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

const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: day !== 'Sunday', from: '08:30', to: '17:30' }));
const contact = (n) => ({ type: 'contact', phone: `+25191100020${n}`, email: 'care@example.test', whatsapp: `+25191100020${n}`, location: 'Kazanchis, Addis Ababa' });
const booking = (title, btn) => ({ type: 'booking', bookingTitle: title, bookingDesc: 'Choose a time that suits you.', bookingBtn: btn });

/** One type per subcategory (vet for Care & Support); order follows real sites (research/market-and-rules.md §2). */
const SITES = [
  { key: 'clinic', type: 'Medical Clinic', sub: 'clinics-specialists', ref: 'Mayo Clinic, One Medical', service: ['General consultation', 30, 800],
    sections: () => [
      { type: 'hero', title: 'Selam Family Clinic', subtitle: 'General practice for adults and children in Kazanchis', cta: 'Book a visit', heroBg: '#0f766e', heroBg2: '#0369a1' },
      { type: 'services', servTitle: 'Services', services: [{ name: 'General consultation', desc: '30 minutes', price: '800 ETB' }, { name: 'Child check-up', desc: '30 minutes', price: '700 ETB' }] },
      booking('Book an appointment', 'Book a time'),
      { type: 'team', teamTitle: 'Our doctors', members: [{ name: 'Dr. Mekdes T.', role: 'General practitioner' }] },
      { type: 'certifications', certsTitle: 'Licence', certs: [{ name: 'Health facility licence', issuer: 'Addis Ababa Health Bureau', year: '2024' }] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week },
      { type: 'faq', faqTitle: 'Before your visit', faqs: [{ question: 'What should I bring?', answer: 'Your ID and any earlier results.' }] }, contact(1)] },
  { key: 'physio', type: 'Physiotherapy', sub: 'therapy-mental-health', ref: 'ATI Physical Therapy', service: ['Physiotherapy session', 45, 1200],
    sections: () => [
      { type: 'hero', title: 'Move Physio', subtitle: 'Physiotherapy for back, knee and sports injuries', cta: 'Book a session', heroBg: '#1d4ed8', heroBg2: '#0ea5e9' },
      { type: 'services', servTitle: 'Treatments', services: [{ name: 'Physiotherapy session', desc: '45 minutes', price: '1,200 ETB' }] },
      booking('Book a session', 'Book a time'),
      { type: 'team', teamTitle: 'Our physiotherapists', members: [{ name: 'Yonas A.', role: 'Physiotherapist' }] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(2)] },
  { key: 'gym', type: 'Gym & Fitness', sub: 'fitness-wellness', ref: 'Equinox, PureGym', service: ['Personal training session', 60, 900],
    sections: () => [
      { type: 'hero', title: 'Bole Fitness', subtitle: 'Gym, classes and personal training', cta: 'Book a free trial', heroBg: '#111827', heroBg2: '#dc2626' },
      { type: 'pricing', pricingTitle: 'Membership', plans: [{ name: 'Monthly', price: '2,500 ETB', period: '/month', features: 'Gym floor, classes' }] },
      { type: 'event_schedule', eventsTitle: 'Class timetable', events: [{ title: 'Spinning', date: 'Mon 7am', price: 'Included' }] },
      booking('Personal training', 'Book a session'),
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(3)] },
  { key: 'lab', type: 'Diagnostic Lab', sub: 'labs-supplies', ref: 'Quest Diagnostics, Labcorp', service: ['Home sample collection', 30, 300],
    sections: () => [
      { type: 'hero', title: 'Kazanchis Diagnostics', subtitle: 'Blood tests and home sample collection', cta: 'Book a test', heroBg: '#7c3aed', heroBg2: '#2563eb' },
      { type: 'items', itemsTitle: 'Tests and prices', items: [{ name: 'Complete blood count', desc: 'No fasting needed', price: '350 ETB' }, { name: 'Lipid profile', desc: 'Fast 10–12 hours', price: '600 ETB' }] },
      booking('Book a test or home collection', 'Book a time'),
      { type: 'certifications', certsTitle: 'Accreditation', certs: [{ name: 'Laboratory licence', issuer: 'EFDA', year: '2025' }] },
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(4)] },
  { key: 'vet', type: 'Veterinary Clinic', sub: 'care-support', ref: 'Banfield, VCA', service: ['Vet consultation', 30, 600],
    sections: () => [
      { type: 'hero', title: 'Paws Vet Clinic', subtitle: 'Care for dogs, cats and farm animals', cta: 'Book a visit', heroBg: '#166534', heroBg2: '#65a30d' },
      { type: 'services', servTitle: 'Services', services: [{ name: 'Vet consultation', desc: '30 minutes', price: '600 ETB' }, { name: 'Vaccination', desc: 'Dogs and cats', price: '450 ETB' }] },
      booking('Book a visit', 'Book a time'),
      { type: 'hours', hoursTitle: 'Opening hours', openingHours: week }, contact(5)] },
];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.HEALTH_CHROMIUM ? { executablePath: process.env.HEALTH_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Clinic ${tag}`, 'Dental Clinic', 'clinics-specialists');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Dental Clinic', 'Gym & Fitness', 'Ambulance Service']) {
      const q = new URLSearchParams({ step: '3', category: 'Health & Medical', template: t, sample: 'starter' });
      await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      const body = (await page.locator('body').textContent()) || '';
      note(`template:${t}`, 'Starter shows generic "Starter Offer / Best Value / Premium Package"', body.includes('Starter Offer') && body.includes('Premium Package'));
      note(`template:${t}`, 'Starter shows invented "500+ customers served"', /500\+/.test(body));
      await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch, booked as a guest.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    let serviceId = null;
    if (AFTER) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name: site.service[0], duration_minutes: site.service[1], price: site.service[2] });
      note(site.key, 'owner adds a bookable service', svc.status, JSON.stringify(svc.body).slice(0, 160));
      serviceId = svc.body?.service?.id ?? null;
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: week.map((d, i) => ({ weekday: i + 1 === 7 ? 0 : i + 1, open: d.open, from: d.from, to: d.to })) });
      note(site.key, 'owner sets bookable hours', hours.status);
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    const created = await api(owner, 'POST', '/api/showrooms', { title, category: 'Health & Medical', business_id: bizId, sections: JSON.stringify(sections), status: 'published', theme_color: sections[0].heroBg });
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
        const bookBtn = page.getByRole('button', { name: /Book a time|Book a session|Book a visit/ }).first();
        note(site.key, 'booking button present', (await bookBtn.count()) > 0);
        if (await bookBtn.count()) {
          await bookBtn.click();
          await page.waitForTimeout(1500);
          const dlg = page.getByRole('dialog').first();
          const txt = (await dlg.textContent().catch(() => '')) || '';
          note(site.key, 'guest must sign in to book', /sign in/i.test(txt));
          // The day buttons are the date picker; the free-time list only shows for a day with free times.
          note(site.key, 'date and time picker offered', (await dlg.locator('input[type="date"], [data-testid="slot-day"], [data-testid="slot-list"]').count()) > 0);
          await page.screenshot({ path: path.join(OUT, `${site.key}-book-1440.png`) });
          if (AFTER && serviceId) {
            // Try the next days until one has free times (the test hours close on Sundays).
            for (let d = 1; d < 5 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click();
              await page.waitForTimeout(800);
            }
            const slot = dlg.locator('[data-testid="slot-list"] button:not([disabled])').first();
            note(site.key, 'free time slots listed', await slot.count());
            if (await slot.count()) {
              await slot.click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              await dlg.getByLabel('Name').fill('Guest Patient').catch(() => {});
              await dlg.getByLabel('Phone').fill('+251911333444').catch(() => {});
              await dlg.getByLabel('Email').fill(`patient-${tag}@example.test`).catch(() => {});
              note(site.key, 'note field warns not to add medical details', /medical details/i.test((await dlg.textContent()) || ''));
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              note(site.key, 'guest booking placed', await visible(dlg.getByText(/Booked|Booking sent|Appointment/), 10000));
              await page.screenshot({ path: path.join(OUT, `${site.key}-booked-1440.png`) });
            }
          }
          await page.keyboard.press('Escape');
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
  for (const id of process.env.HEALTH_KEEP ? [] : cleanup) { // HEALTH_KEEP=1 keeps the test sites to inspect
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
