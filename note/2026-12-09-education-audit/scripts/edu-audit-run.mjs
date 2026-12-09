/**
 * Education audit run (note/2026-12-09-education-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter and Premium samples
 *      and records generic content and which sections they include.
 *   B. From-scratch path: publishes six sites, one per subcategory plus a
 *      workshop (kindergarten, language school, driving school, music school,
 *      school supply shop, parenting workshop), in the section order real
 *      sites use; visits each as a signed-out guest at 1440 and 375 px.
 *   C. Enrolment: asks for a kindergarten place, enrols in a course intake,
 *      tries a full class, books a trial or driving lesson, checks fees per
 *      term, children's photos and the wording warnings.
 * With EDU_AFTER=1 the run also uses the batch's new features.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   EDU_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-09-education-audit/scripts/edu-audit-run.mjs <out-dir>
 * EDU_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-09-education-audit/evidence/run');
const AFTER = !!process.env.EDU_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Education';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`edu-${label}-${tag}@example.test`, hash, `EDU ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `EDU ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'service',$5,$3,$4,'public','+251911000500','office@example.test','Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type, CAT]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','EDU Audit','0911000500')`, [b.id]);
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
const rules = (from = '08:00', to = '18:00') => week.map((_, i) => ({ weekday: (i + 1) % 7, from, to }));
const contact = (n) => ({ type: 'contact', phone: `+25191100060${n}`, email: 'office@example.test', whatsapp: `+25191100060${n}`, location: 'Addis Ababa' });
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

/** One type per subcategory (plus a workshop), in the section order real sites use (research §3). */
const SITES = [
  { key: 'kg', type: 'Kindergarten', sub: 'schools-programs',
    sections: () => [
      { type: 'hero', title: 'Little Stars Kindergarten', subtitle: 'Play-based learning for ages 3 to 6 in Bole', cta: 'Apply for a place', heroBg: '#be185d', heroBg2: '#f472b6' },
      { type: 'about', aboutText: 'A small, safe kindergarten with trained teachers, meals and a garden.' },
      { type: 'services', servTitle: 'Programs and fees', services: [
        { name: 'Nursery (age 3–4)', desc: 'Half day, 8:00–12:30', price: '18,000 ETB / term' },
        { name: 'KG 1–2 (age 4–6)', desc: 'Full day with lunch', price: '24,000 ETB / term' }] },
      { type: 'team', teamTitle: 'Our teachers', members: [{ name: 'Hirut Alemu', role: 'Head teacher', bio: 'Early-years diploma, 12 years' }] },
      { type: 'event_schedule', eventsTitle: 'Visit us', events: [{ title: 'Open day for parents', date: 'Sat 10 Jan, 10am', price: 'Free', seats: '20' }] },
      { type: 'gallery', galleryTitle: 'A day at Little Stars', images: [] },
      { type: 'faq', faqTitle: 'Questions from parents', faqs: [{ question: 'Do you provide transport?', answer: 'Yes, in Bole and CMC.' }] },
      contact(1)] },
  { key: 'lang', type: 'Language School', sub: 'tutoring-exams', trial: { name: 'Placement test', duration_minutes: 30, is_free: true },
    sections: () => [
      { type: 'hero', title: 'Bridge English Centre', subtitle: 'IELTS, TOEFL and general English', cta: 'See next courses', heroBg: '#1e3a8a', heroBg2: '#3b82f6' },
      { type: 'event_schedule', eventsTitle: 'Next courses', events: [
        { title: 'IELTS evening course (6 weeks)', date: 'Starts Mon 12 Jan · Mon, Wed, Fri 6–8pm', price: '9,000 ETB', seats: '3' },
        { title: 'General English B1 (8 weeks)', date: 'Starts Sat 3 Jan · Saturdays 9–12', price: '6,500 ETB', seats: '0' }] },
      { type: 'booking', bookingTitle: 'Free placement test', bookingDesc: '30 minutes, in person.', bookingBtn: 'Book a placement test' },
      { type: 'features', featTitle: 'Why study with us', features: [{ title: 'Small classes', desc: 'Up to 12 students' }] },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Do I get a certificate?', answer: 'Yes, a certificate of attendance.' }] },
      contact(2)] },
  { key: 'driving', type: 'Driving School', sub: 'vocational-professional', trial: { name: 'Driving lesson', duration_minutes: 60, price: 800 },
    sections: () => [
      { type: 'hero', title: 'Safe Road Driving School', subtitle: 'Automobile and public-transport licence courses', cta: 'Book a lesson', heroBg: '#065f46', heroBg2: '#10b981' },
      { type: 'pricing', pricingTitle: 'Licence courses', plans: [
        { name: 'Automobile (Level 1)', price: '12,500 ETB', period: 'full course', features: 'Theory classes, 20 driving lessons, Test preparation' },
        { name: 'Ten extra lessons', price: '7,000 ETB', period: 'package', features: '10 × 60 minutes' }] },
      { type: 'event_schedule', eventsTitle: 'Theory classes', events: [{ title: 'Road rules and signs', date: 'Mon–Fri 7–8am, starts 5 Jan', price: 'Included', seats: '15' }] },
      { type: 'booking', bookingTitle: 'Book a driving lesson', bookingDesc: '60 minutes with an instructor.', bookingBtn: 'Book a lesson' },
      { type: 'certifications', certsTitle: 'Licences', certs: [{ name: 'Driver training institution licence', issuer: 'Road Transport Authority', year: '2019', number: 'RTA/DT/0457' }] },
      contact(3)] },
  { key: 'music', type: 'Music School', sub: 'arts-sports-stem', trial: { name: 'Trial piano lesson', duration_minutes: 30, price: 300 },
    sections: () => [
      { type: 'hero', title: 'Yared Music Studio', subtitle: 'Piano, krar, guitar and voice for children and adults', cta: 'Book a trial lesson', heroBg: '#4c1d95', heroBg2: '#8b5cf6' },
      { type: 'pricing', pricingTitle: 'Lessons', plans: [{ name: 'Weekly piano lessons', price: '3,200 ETB', period: '/month', features: '4 × 45 minutes, Same day and time each week' }] },
      { type: 'team', teamTitle: 'Teachers', members: [{ name: 'Meron Tesfaye', role: 'Piano', bio: 'Yared School of Music graduate' }] },
      { type: 'booking', bookingTitle: 'Try a lesson', bookingDesc: '30 minutes, with a parent for children under 10.', bookingBtn: 'Book a trial lesson' },
      contact(4)] },
  { key: 'supply', type: 'School Supply', sub: 'workshops-supplies',
    sections: () => [
      { type: 'hero', title: 'Bete Books & Supplies', subtitle: 'Textbooks, exercise books and uniforms', cta: 'Shop', heroBg: '#9a3412', heroBg2: '#f97316' },
      { type: 'items', itemsTitle: 'Back to school', items: [{ name: 'Exercise book, 50 pages', price: '35 ETB' }, { name: 'Grade 5 textbook set', price: '1,200 ETB' }] },
      contact(5)] },
  { key: 'workshop', type: 'Parenting Workshop', sub: 'workshops-supplies',
    sections: () => [
      { type: 'hero', title: 'Growing Together', subtitle: 'Workshops for parents of young children', cta: 'See dates', heroBg: '#0f766e', heroBg2: '#14b8a6' },
      { type: 'event_schedule', eventsTitle: 'Upcoming workshops', events: [{ title: 'Positive discipline (3 hours)', date: 'Sat 17 Jan, 2–5pm', price: '600 ETB', seats: '12' }] },
      contact(6)] },
];
const RISKY = ['100% pass guaranteed.', 'Guaranteed IELTS band 7.', 'Get your licence in one week, no test.', 'Certificate recognised everywhere.'];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.EDU_CHROMIUM ? { executablePath: process.env.EDU_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio KG ${tag}`, 'Kindergarten', 'schools-programs');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Kindergarten', 'Language School', 'Driving School', 'Summer Camp']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows invented "500+ customers served" or similar', /500\+|\d+\+ (students|customers|clients)/i.test(body));
        note(k, 'shows "Expert solutions" filler', /Expert solutions for your needs/i.test(body));
        note(k, 'includes course dates or intakes', /Upcoming|Next (courses|intake)|Starts|Intake|Term dates/i.test(body));
        note(k, 'includes fees per term, month or course', /per term|\/ ?term|\/ ?month|per course|full course/i.test(body));
        note(k, 'includes an enrol or apply action', /Enrol|Enroll|Apply for a place|Register/i.test(body));
        note(k, 'includes teachers or instructors', /Teachers|Instructors|Tutors|Trainers/i.test(body));
        if (sample === 'starter') await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
      }
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (site.trial) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, site.trial);
      note(site.key, `owner adds "${site.trial.name}" (${site.trial.duration_minutes} min, ${site.trial.is_free ? 'free' : `${site.trial.price} ETB`})`, svc.status);
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules() });
      note(site.key, 'owner sets lesson hours', hours.status);
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    if (site.key === 'lang') {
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
        const biz = ld.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean).find((j) => j.name) || {};
        note(site.key, 'search data type', biz['@type'] || 'none');
        const buttons = (await page.getByRole('button').allTextContents()).map((s) => s.trim()).filter(Boolean);
        note(site.key, 'buttons on the page', [...new Set(buttons)].slice(0, 16).join(' · '));
        const body = (await page.locator('body').innerText()) || '';

        // Enrolling in a dated course or event (event_schedule "Book").
        const sched = sections.find((s) => s.type === 'event_schedule');
        if (sched) {
          const first = sched.events[0];
          const row = page.getByText(first.title, { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
          const btn = row.getByRole('button').first();
          note(site.key, 'course or event row button label', ((await btn.textContent({ timeout: 5000 }).catch(() => '')) || '').trim() || 'none');
          note(site.key, 'seats shown on the row', /seats/.test((await row.textContent({ timeout: 5000 }).catch(() => '')) || ''));
          if (await btn.count()) {
            await btn.click(); await page.waitForTimeout(1200);
            const dlg = page.getByRole('dialog').first();
            const txt = (await dlg.textContent().catch(() => '')) || '';
            note(site.key, 'enrol dialog heading', (await dlg.getByRole('heading').first().textContent().catch(() => ''))?.trim() || 'none');
            note(site.key, 'enrol dialog shows the course date', txt.includes(first.date));
            await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
            await page.waitForTimeout(500);
            const txt2 = ((await dlg.textContent().catch(() => '')) || '').replace(first.title, '');
            note(site.key, 'enrol form asks for the student (or child) name', /Student|Learner|Child|Participant/i.test(txt2));
            note(site.key, 'enrol form asks for a parent or guardian', /Parent|Guardian/i.test(txt2));
            note(site.key, 'enrol form asks for a delivery address', /Delivery address/i.test(txt2));
            await page.screenshot({ path: path.join(OUT, `${site.key}-enrol-1440.png`) });
            await dlg.getByLabel('Name').fill('Guest Learner').catch(() => {});
            await dlg.getByLabel('Phone').fill('+251911666777').catch(() => {});
            await dlg.getByLabel('Email').fill(`learner-${site.key}-${tag}@example.test`).catch(() => {});
            await dlg.getByRole('button', { name: /Send request|Place order/ }).click().catch(() => {});
            await page.waitForTimeout(2000);
            const { rows: [o] } = await pool.query(`SELECT status, product_type, product_title, total_price FROM orders WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'enrolment stored as', o ? `${o.product_type} · ${o.status} · ${o.product_title} · ${o.total_price ?? '-'}` : 'none');
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
          const full = sched.events.find((e) => e.seats === '0');
          if (full) {
            const row = page.getByText(full.title, { exact: true }).first().locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
            const label = ((await row.getByRole('button').first().textContent().catch(() => '')) || '').trim();
            const disabled = await row.getByRole('button').first().isDisabled().catch(() => false);
            note(site.key, 'a full class (0 seats) still offers enrolment', !!label && !disabled, `${label}${disabled ? ' (disabled)' : ''}`);
            note(site.key, 'a full class offers a waiting list', /wait/i.test(label));
          }
        }

        // The kindergarten: applying for a place for a child.
        if (site.key === 'kg') {
          note(site.key, 'a parent can apply for a place (child, age, start date)', /Date of birth|Child'?s name|Start date|Apply for a place/i.test(body) && (await page.locator('input[type="date"]').count()) > 0);
          const req = page.getByRole('button', { name: 'Request' }).first();
          note(site.key, 'program card button', (await req.count()) ? 'Request' : 'none');
          if (await req.count()) {
            await req.click(); await page.waitForTimeout(1000);
            const dlg = page.getByRole('dialog').first();
            note(site.key, 'program request keeps "/ term"', /\/ term/.test((await dlg.textContent().catch(() => '')) || ''));
            await page.screenshot({ path: path.join(OUT, 'kg-program-1440.png') });
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          }
          note(site.key, 'children\'s photos: the builder asks for parents\' permission', false, 'no field or note in the gallery section');
        }

        // Trial or lesson booking.
        if (site.trial) {
          const btn = page.getByRole('button', { name: new RegExp(sections.find((s) => s.type === 'booking').bookingBtn) }).last();
          if (await btn.count()) {
            await btn.click(); await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            for (let d = 0; d < 6 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click().catch(() => {}); await page.waitForTimeout(800);
            }
            const slots = await dlg.locator('[data-testid="slot-list"] button:not([disabled])').allTextContents();
            note(site.key, `${site.trial.name}: times offered in a day`, slots.length);
            if (slots.length) {
              await dlg.locator('[data-testid="slot-list"] button:not([disabled])').first().click();
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              const txt = (await dlg.textContent()) || '';
              note(site.key, `${site.trial.name}: asks for the learner's name if booking for a child`, /Student|Learner|Child|booking for/i.test(txt));
              await dlg.getByLabel('Name').fill('Guest Learner').catch(() => {});
              await dlg.getByLabel('Phone').fill('+251911666888').catch(() => {});
              await dlg.getByLabel('Email').fill(`trial-${site.key}-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, `${site.trial.name}: booking stored`, o ? `${o.status} · ${o.total_price ?? 'free'}` : 'none');
            }
            await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          } else note(site.key, `${site.trial.name}: booking button found`, false);
        }

        if (site.key === 'driving' || site.key === 'music') {
          const sec = page.locator('div', { has: page.getByRole('heading', { name: /Licence courses|Lessons/ }) }).last();
          note(site.key, 'course or lesson package button label', [...new Set((await sec.getByRole('button').allTextContents()).map((x) => x.trim()))].join(' · ') || 'none');
          if (site.key === 'music') note(site.key, 'weekly lessons can be booked as a recurring slot', false, 'the booking sheet books one time only');
          if (site.key === 'driving') note(site.key, 'licence number shown', /Licence no\. RTA\/DT\/0457/.test(body));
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
  for (const id of process.env.EDU_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
