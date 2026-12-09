/**
 * Professional Services audit run (note/2026-12-05-professional-services-audit/REPORT.md).
 * Builder A (no-code owner) only; builder B (developers) is a plan in docs.
 *
 * LOCAL stack only (local-stack.sh up). Creates throw-away owners and
 * businesses, then:
 *   A. Template path: opens Studio on four types' Starter and Premium samples
 *      and records generic content and which sections they include.
 *   B. From-scratch path: publishes six sites, one per subcategory (law firm,
 *      accountant, graphic designer, IT support, recruiter, wedding planner),
 *      in the section order real sites use; visits each as a signed-out guest
 *      at 1440 and 375 px.
 *   C. Enquiries: books a consultation, opens "Get Quote" as a guest, checks
 *      package buttons, job applications and the wording warnings.
 * With PRO_AFTER=1 the run also uses the batch's new features.
 *
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   PRO_CHROMIUM=/opt/pw-browsers/chromium node note/2026-12-05-professional-services-audit/scripts/pro-audit-run.mjs <out-dir>
 * PRO_KEEP=1 keeps the test users and sites.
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
const OUT = process.argv[2] || path.join(root, 'note/2026-12-05-professional-services-audit/evidence/run');
const AFTER = !!process.env.PRO_AFTER;
fs.mkdirSync(OUT, { recursive: true });
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (site, check, value, detail = '') => results.push({ site, check, value, detail: String(detail).slice(0, 400) });
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const CAT = 'Professional Services';

async function makeUser(label) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`ps-${label}-${tag}@example.test`, hash, `PS ${label}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `PS ${label}`]);
  return u;
}
async function makeBusiness(ownerId, name, type, sub) {
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,'service',$5,$3,$4,'public','+251911000500','office@example.test','Addis Ababa') RETURNING id`,
    [ownerId, name, sub, type, CAT]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','PS Audit','0911000500')`, [b.id]);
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
const contact = (n) => ({ type: 'contact', phone: `+25191100050${n}`, email: 'office@example.test', whatsapp: `+25191100050${n}`, location: 'Addis Ababa' });
const ymd = (days) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

/** One type per subcategory, in the section order real sites use (research §3). */
const SITES = [
  { key: 'law', type: 'Law Firm', sub: 'legal-compliance', consult: true,
    sections: () => [
      { type: 'hero', title: 'Abebe & Partners', subtitle: 'Business and family law in Addis Ababa', cta: 'Book a consultation', heroBg: '#1e293b', heroBg2: '#334155' },
      { type: 'services', servTitle: 'Practice areas', services: [
        { name: 'Initial consultation', desc: '45 minutes with an advocate. We win every case we take.', price: '1,500 ETB' },
        { name: 'Company formation', desc: 'Memorandum, registration and trade licence', price: 'Get Quote' },
        { name: 'Contract review', desc: 'Leases, employment and supply contracts', price: 'From 3,000 ETB' }] },
      { type: 'team', teamTitle: 'Our advocates', members: [{ name: 'Abebe Kebede', role: 'Managing partner', bio: 'Licensed for all federal courts' }] },
      { type: 'certifications', certsTitle: 'Licences', certs: [{ name: 'Federal advocacy licence', issuer: 'Ministry of Justice', year: '2015', ...(AFTER ? { number: 'FA/1234/15' } : {}) }] },
      { type: 'booking', bookingTitle: 'Book a consultation', bookingDesc: 'In person or by phone.', bookingBtn: 'Book a consultation' },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Is the first meeting confidential?', answer: 'Yes.' }] },
      contact(1)] },
  { key: 'accounting', type: 'Accounting & Tax', sub: 'finance-insurance',
    sections: () => [
      { type: 'hero', title: 'Ledger Plus', subtitle: 'Bookkeeping and tax filing for small businesses', cta: 'See our packages', heroBg: '#064e3b', heroBg2: '#047857' },
      { type: 'pricing', pricingTitle: 'Monthly packages', plans: [
        { name: 'Starter', price: '3,000 ETB', period: '/month', features: 'Bookkeeping, Monthly VAT return' },
        { name: 'Business', price: '7,500 ETB', period: '/month', features: 'Bookkeeping, VAT and payroll, Annual accounts' }] },
      { type: 'services', servTitle: 'One-off services', services: [{ name: 'Annual tax return', desc: 'For sole traders and PLCs', price: 'Get Quote' }] },
      { type: 'faq', faqTitle: 'Questions', faqs: [{ question: 'Which documents do you need?', answer: 'Sales and purchase invoices, bank statements.' }] },
      contact(2)] },
  { key: 'creative', type: 'Graphic Design', sub: 'creative-marketing',
    sections: () => [
      { type: 'hero', title: 'Kelem Studio', subtitle: 'Logos, packaging and brand identity', cta: 'Start a project', heroBg: '#7c2d12', heroBg2: '#ea580c' },
      { type: 'portfolio', portTitle: 'Recent work', portfolio: [{ title: 'Coffee brand identity', desc: 'Logo, packaging and signage', client: 'Buna Co.' }, { title: 'Bank annual report', desc: '64-page layout', client: 'A bank' }] },
      { type: 'services', servTitle: 'Services', services: [{ name: 'Logo design', desc: 'Three concepts, two rounds of changes', price: 'Get Quote' }, { name: 'Brand package', desc: 'Logo, colours, type and templates', price: 'From 25,000 ETB' }] },
      ...(AFTER ? [{ type: 'quote_request', quoteTitle: 'Start a project', quoteDesc: 'What, when and roughly what budget', quoteServices: 'Logo design, Brand package' }] : []),
      contact(3)] },
  { key: 'it', type: 'IT Support', sub: 'engineering-it',
    sections: () => [
      { type: 'hero', title: 'NetFix', subtitle: 'IT support for offices', cta: 'Get support', heroBg: '#1e3a8a', heroBg2: '#2563eb' },
      { type: 'pricing', pricingTitle: 'Support plans', plans: [{ name: 'Office 10', price: '9,000 ETB', period: '/month', features: 'Up to 10 computers, Remote help, One visit a month' }] },
      { type: 'services', servTitle: 'Services', services: [{ name: 'Network setup', desc: 'Cabling, Wi-Fi and firewall', price: 'Get Quote' }] },
      contact(4)] },
  { key: 'hr', type: 'HR & Recruitment', sub: 'business-support',
    sections: () => [
      { type: 'hero', title: 'TalentLink', subtitle: 'We find staff for growing companies', cta: 'Hire with us', heroBg: '#4c1d95', heroBg2: '#7c3aed' },
      { type: 'services', servTitle: 'For employers', services: [{ name: 'Recruitment', desc: 'Shortlist in two weeks', price: 'Get Quote' }] },
      { type: 'job_openings', jobsTitle: 'Open jobs', jobs: [{ title: 'Accountant', type: 'Full-time', desc: 'For a manufacturing client', salary: 'Negotiable' }] },
      contact(5)] },
  { key: 'events', type: 'Wedding Planner', sub: 'events-life-services',
    sections: () => [
      { type: 'hero', title: 'Melkam Events', subtitle: 'Weddings planned from start to finish', cta: 'Check a date', heroBg: '#831843', heroBg2: '#be185d' },
      { type: 'services', servTitle: 'Packages', services: [{ name: 'Full planning', desc: 'Venue, decor, catering and day-of team', price: 'Get Quote' }, { name: 'Day-of coordination', desc: 'For couples who planned themselves', price: 'From 40,000 ETB' }] },
      ...(AFTER ? [{ type: 'event_request', eventTitle: 'Check a date', eventDesc: 'Tell us the date and how many guests.' }] : []),
      contact(6)] },
];
const RISKY = ['We win every case we take.', 'Visa approval guaranteed.', 'Guaranteed returns of 30% a year.', '100% success rate.'];

const cleanup = [];
let browser;
try {
  browser = await chromium.launch(process.env.PRO_CHROMIUM ? { executablePath: process.env.PRO_CHROMIUM } : {});

  // A. Template path.
  {
    const studio = await makeUser('studio'); cleanup.push(studio.id);
    await makeBusiness(studio.id, `Studio Law ${tag}`, 'Law Firm', 'legal-compliance');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
    await page.getByLabel(/email/i).first().fill(studio.email);
    await page.getByLabel(/^password/i).first().fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
    for (const t of ['Law Firm', 'Accounting & Tax', 'Graphic Design', 'Funeral Services']) {
      for (const sample of ['starter', 'premium']) {
        const q = new URLSearchParams({ step: '3', category: CAT, template: t, sample });
        await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2500);
        const body = (await page.locator('body').innerText()) || '';
        const k = `template:${t}:${sample}`;
        note(k, 'shows generic "Starter Offer / Best Value / Premium Package"', /Starter Offer/.test(body) && /Best Value/.test(body));
        note(k, 'shows invented "500+ customers served"', /500\+/.test(body));
        note(k, 'shows "Professional Services / Expert solutions" filler', /Expert solutions for your needs/i.test(body));
        note(k, 'includes a booking section', /Book an Appointment|Book a consultation|Book a time|Book now/i.test(body));
        note(k, 'includes licences and certificates', /Licences|Credentials|Certificates/i.test(body));
        note(k, 'includes past work (portfolio or case studies)', /Recent work|Portfolio|Our work|Case stud/i.test(body));
        note(k, 'includes a request-a-quote form with budget or deadline', /Budget|Deadline|Project brief/i.test(body));
        if (sample === 'starter') await page.screenshot({ path: path.join(OUT, `template-${t.replace(/\W+/g, '-').toLowerCase()}-1440.png`) });
      }
    }
    await ctx.close();
  }

  // B + C. Sites built from scratch.
  for (const site of SITES) {
    const owner = await makeUser(site.key); cleanup.push(owner.id);
    const bizId = await makeBusiness(owner.id, `${site.type} ${tag}`, site.type, site.sub);
    if (site.consult) {
      const svc = await api(owner, 'POST', `/api/businesses/${bizId}/services`, { name: 'Initial consultation', duration_minutes: 45, price: 1500, ...(AFTER ? { meeting_modes: ['in_person', 'phone', 'video'] } : {}) });
      note(site.key, 'owner adds a 45-minute consultation (1,500 ETB)', svc.status);
      const hours = await api(owner, 'PUT', `/api/businesses/${bizId}/availability`, { rules: rules().map((r) => ({ ...r, from: '09:00', to: '17:00' })) });
      note(site.key, 'owner sets office hours', hours.status);
    }
    const sections = site.sections();
    const title = `${sections[0].title} ${tag}`;
    sections[0].title = title;
    if (site.key === 'law') {
      // One phrase at a time: a rule reports its first match in a text only.
      for (const r of RISKY) {
        const one = await api(owner, 'POST', `/api/businesses/${bizId}/publish-check`, { sections: [...sections.slice(0, 1), { type: 'about', aboutText: r }] });
        const found = (one.body.phrases || []).map((p) => `${p.phrase} (${p.topic})`);
        note(site.key, `wording warning for "${r}"`, found.length > 0, found.join(' | '));
      }
      const chk = await api(owner, 'POST', `/api/businesses/${bizId}/publish-check`, { sections });
      note(site.key, 'publish topics for a law firm', (chk.body.topics || []).map((t) => t.id ?? t).join(', '));
    }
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
        note(site.key, 'buttons on the page', [...new Set(buttons)].slice(0, 14).join(' · '));

        if (site.consult) {
          const btn = page.getByRole('button', { name: /Book a consultation/ }).last();
          note(site.key, 'consultation button opens booking (not contact)', (await btn.count()) > 0 && !(await page.getByTestId('booking-contact').count()));
          if (await btn.count()) {
            await btn.click();
            await page.waitForTimeout(1500);
            const dlg = page.getByRole('dialog').first();
            for (let d = 0; d < 6 && !(await dlg.locator('[data-testid="slot-list"] button').count()); d++) {
              await dlg.locator('[data-testid="slot-day"]').nth(d).click().catch(() => {}); await page.waitForTimeout(800);
            }
            const slots = await dlg.locator('[data-testid="slot-list"] button:not([disabled])').allTextContents();
            note(site.key, 'consultation times offered in a day', slots.length);
            if (slots.length) {
              await dlg.locator('[data-testid="slot-list"] button:not([disabled])').first().click();
              if (AFTER) {
                const modes = await dlg.locator('[data-testid="meeting-modes"] label').allTextContents();
                note(site.key, 'after: meeting choices offered', modes.join(' · '));
                await dlg.getByLabel('Video call').check().catch(() => {});
              }
              await dlg.getByRole('button', { name: 'Continue' }).click().catch(() => {});
              const txt = (await dlg.textContent()) || '';
              note(site.key, 'asks how to meet (in person, phone or video)', /in person|by phone|video|online/i.test(txt));
              note(site.key, 'warns not to send confidential details before engagement', /confidential|do not (share|send|include)|not (yet )?your (lawyer|advocate)|lawyer-client|client relationship/i.test(txt));
              await page.screenshot({ path: path.join(OUT, `${site.key}-book-1440.png`) });
              await dlg.getByLabel('Name').fill('Guest Client').catch(() => {});
              await dlg.getByLabel('Phone').fill('+251911555777').catch(() => {});
              await dlg.getByLabel('Email').fill(`client-${tag}@example.test`).catch(() => {});
              await dlg.getByRole('button', { name: /Book|Request/ }).last().click().catch(() => {});
              await page.waitForTimeout(2500);
              const { rows: [o] } = await pool.query(`SELECT status, total_price, meeting_mode FROM orders WHERE seller_id=$1 AND product_type='appointment' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
              note(site.key, 'consultation booking stored', o ? `${o.status} · ${o.total_price} ETB${o.meeting_mode ? ` · ${o.meeting_mode}` : ''}` : 'none');
            }
            await page.keyboard.press('Escape');
          }
        }

        // "Get Quote" as a signed-out visitor.
        const quote = page.getByRole('button', { name: 'Get Quote' }).first();
        if (await quote.count()) {
          await quote.click(); await page.waitForTimeout(1200);
          const txt = (await page.locator('body').innerText()) || '';
          note(site.key, '"Get Quote": a guest must sign in', /Sign in to send a service request|Sign in to continue/.test(txt));
          note(site.key, '"Get Quote": asks for budget and deadline', /Budget/i.test(txt) && /Deadline|When do you need|Needed by/i.test(txt));
          note(site.key, '"Get Quote" opens as a dialog', (await page.getByRole('dialog').count()) > 0);
          await page.screenshot({ path: path.join(OUT, `${site.key}-quote-1440.png`) });
          if (AFTER && (await page.getByRole('dialog').count())) {
            const dlg = page.getByRole('dialog').first();
            note(site.key, 'after: quote form shows the confidentiality note', await dlg.getByTestId('confidential-note').count() > 0);
            await dlg.getByLabel('Tell us a little more').fill('A short description of what we need.');
            await dlg.getByLabel('Budget (optional)').selectOption('10,000 – 50,000 ETB');
            await dlg.getByLabel('Needed by (optional)').fill(ymd(30));
            await dlg.getByLabel('Name').fill('Guest Client');
            await dlg.getByLabel('Phone').fill('+251911555888');
            await dlg.getByLabel('Email').fill(`quote-${site.key}-${tag}@example.test`);
            await dlg.getByRole('button', { name: 'Send request' }).click();
            await page.waitForTimeout(2000);
            const { rows: [q] } = await pool.query(`SELECT status, product_title, budget_text, to_char(needed_by,'YYYY-MM-DD') AS needed_by FROM orders WHERE seller_id=$1 AND product_type='quote' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'after: guest quote request stored in Orders', q ? `${q.status} · ${q.product_title} · ${q.budget_text} · ${q.needed_by}` : 'none');
          }
          await page.keyboard.press('Escape');
          await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
          await page.waitForTimeout(500);
        }
        if (site.sections().some((s) => s.type === 'pricing')) {
          const card = page.locator(`text=/month`).first();
          const sec = page.locator('div', { has: page.getByRole('heading', { name: /packages|plans/i }) }).last();
          const btns = await sec.getByRole('button').count();
          note(site.key, 'a package can be chosen or requested', btns > 0, `${btns} buttons; ${(await card.count()) ? 'monthly price shown' : ''}`);
          note(site.key, 'package button label', [...new Set((await sec.getByRole('button').allTextContents()).map((x) => x.trim()))].join(' · '));
        }
        if (site.key === 'creative') {
          const body = (await page.locator('body').innerText()) || '';
          note(site.key, 'portfolio shown', /Coffee brand identity/.test(body));
          note(site.key, 'portfolio asks the client for permission to show the work', false, 'no field in the builder');
          if (AFTER) note(site.key, 'after: "Request a quote" section with budget and deadline', /Budget/.test(body) && /Needed by/.test(body));
        }
        if (site.key === 'hr') {
          const body = (await page.locator('body').innerText()) || '';
          note(site.key, 'job seekers can apply on the site', /Apply/i.test((await page.getByRole('button').allTextContents()).join(' ')), /Contact us to apply/.test(body) ? '"Contact us to apply" only' : '');
          if (AFTER) {
            await page.getByRole('button', { name: 'Apply for Accountant' }).click();
            const dlg = page.getByRole('dialog').first();
            note(site.key, 'after: application form has no CV upload', (await dlg.locator('input[type="file"]').count()) === 0);
            await dlg.getByLabel('Name').fill('Job Seeker');
            await dlg.getByLabel('Phone').fill('+251911555999');
            await dlg.getByLabel('Email').fill(`seeker-${tag}@example.test`);
            await dlg.getByLabel('A few words about you (optional)').fill('Five years in manufacturing accounts.');
            await dlg.getByLabel('Link to your work or profile (optional)').fill('https://example.test/profile');
            await dlg.getByRole('button', { name: 'Send application' }).click();
            await page.waitForTimeout(2000);
            const { rows: [a] } = await pool.query(`SELECT status, product_title, notes FROM orders WHERE seller_id=$1 AND product_type='application' ORDER BY created_at DESC LIMIT 1`, [owner.id]);
            note(site.key, 'after: application stored in Orders', a ? `${a.status} · ${a.product_title} · ${String(a.notes).replace(/\n/g, ' / ')}` : 'none');
            await page.keyboard.press('Escape');
          }
        }
        if (site.key === 'events') {
          const body = (await page.locator('body').innerText()) || '';
          note(site.key, 'a date can be asked for', /Event date|Check a date/i.test(body) && (await page.locator('input[type="date"]').count()) > 0);
        }
        if (AFTER && site.key === 'law') note(site.key, 'after: licence number shown', /Licence no\. FA\/1234\/15/.test((await page.locator('body').innerText()) || ''));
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
  for (const id of process.env.PRO_KEEP ? [] : cleanup) {
    await pool.query('DELETE FROM orders WHERE buyer_id=$1 OR seller_id=$1', [id]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id=$1', [id]).catch(() => {});
  }
  await pool.end();
}
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 1));
