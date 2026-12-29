/**
 * 300-type build run (note/2026-12-11-300-type-build-run/README.md).
 * Builder A (no-code owner) only. LOCAL stack only.
 *
 * For every business type in lib/businessTaxonomy.ts (300) and both template samples (600 sites):
 *   Owner:   Starter — signs in, opens Showroom Studio on the type's template, presses Publish
 *            (expects the "replace the sample details" message), replaces the sample contact
 *            details, removes the sample photos (photos are another session's work), presses
 *            Publish, confirms "Before you publish" and lands on the live site.
 *            Premium — the same edits sent through the API Studio uses (faster).
 *   Visitor: opens the site signed out at 1440 and 375 px; records errors, sideways scrolling,
 *            missing sections and broken text; then presses each distinct action button,
 *            fills any form it opens like a customer and sends it, recording the API answers.
 *
 * Input: samples.json from dump.ts (every sample's sections, as Studio builds them).
 * Usage (after `source ~/.nodbusiness-local/env.sh`):
 *   node note/2026-12-11-300-type-build-run/scripts/build-run.mjs <samples.json> <out-dir> [workers] [filter]
 * filter: plain text looked for in "category|type|sample", upper or lower case.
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
const [, , SAMPLES, OUT, WORKERS = '4', FILTER = ''] = process.argv;
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Run300-${crypto.randomBytes(9).toString('hex')}`;
const HASH = await bcrypt.hash(PASSWORD, 10);
const visible = (loc, ms = 6000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ymd = (days) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

const PLACEHOLDERS = {
  'City, Country': 'Bole Road, Addis Ababa',
  '+251 911 234 567': '+251 911 700 300',
  '+251911234567': '+251911700300',
  'hello@example.com': `owner-${tag}@example.test`,
  'https://facebook.com/': 'https://facebook.com/run300shop',
  'https://instagram.com/': 'https://instagram.com/run300shop',
  'https://t.me/': 'https://t.me/run300shop',
};

let n = 0;
async function makeOwner(job) {
  const i = ++n;
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE) RETURNING id, email`,
    [`r300-${i}-${tag}@example.test`, HASH, `R300 owner ${i}`]);
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, `R300 owner ${i}`]);
  const { rows: [b] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                             business_contact_phone, business_contact_email, business_address)
     VALUES ($1,$2,$3,$4,$5,$6,'public','+251911700300',$7,'Bole Road, Addis Ababa') RETURNING id`,
    [u.id, `${job.type} ${job.sample} ${tag}`, job.legacy, job.category, job.sub, job.type, `owner-${tag}@example.test`]);
  await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','R300 Owner','0911700300')`, [b.id]);
  return { user: u, businessId: b.id };
}

const token = (id) => jwt.sign({ sub: id, type: 'access', demo: false }, process.env.JWT_SECRET, { expiresIn: '30m', jwtid: crypto.randomUUID() });
async function api(user, method, url, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${token(user.id)}`;
  const res = await fetch(`${API}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const out = { status: res.status, body: await res.json().catch(() => ({})) };
  if (out.status === 409 && out.body.error === 'acknowledgement_required' && out.body.missing?.length) {
    const ack = await api(user, 'POST', `/api/businesses/${out.body.businessId}/acknowledgements`, { topics: out.body.missing });
    if (ack.status !== 201) return out;
    const again = await api(user, 'PUT', `/api/showrooms/${out.body.draftId}`, body);
    return method === 'POST' && again.status === 200 ? { ...again, status: 201 } : again;
  }
  return out;
}

/** The owner's own words over a template fill-in ("Add the price" -> "500 ETB"). */
function ownText(hint) {
  if (/price|fee|cost/i.test(hint)) return '500 ETB';
  if (/date|when/i.test(hint)) return 'Every Saturday';
  if (/phone/i.test(hint)) return PLACEHOLDERS['+251 911 000 000'] || '+251 911 222 333';
  return 'Our own details';
}

/** What an owner does to a sample before publishing: own contact details, no sample photos. */
function ownerEdits(value) {
  if (typeof value === 'string') {
    if (/[?&]nb-sample=1(?=$|[&#])/i.test(value)) return '';
    if (/^Add\s/.test(value)) return ownText(value);
    return Object.prototype.hasOwnProperty.call(PLACEHOLDERS, value.trim()) ? PLACEHOLDERS[value.trim()] : value;
  }
  if (Array.isArray(value)) {
    return value.map(ownerEdits).filter((v) => !(v && typeof v === 'object' && !Array.isArray(v) && 'url' in v && !v.url && Object.keys(v).length <= 2));
  }
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, ownerEdits(v)]));
  return value;
}

/* ───────────── Owner: Studio (Starter) ───────────── */
async function buildInStudio(browser, job, owner, rec) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  try {
    // Sign in once the page is interactive; a click before hydration only reloads /login (no fields are sent).
    for (let attempt = 1; ; attempt++) {
      await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' }).catch(() => {});
      await page.getByLabel(/email/i).first().fill(owner.user.email);
      await page.getByLabel(/^password/i).first().fill(PASSWORD);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      const ok = await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000, waitUntil: 'commit' }).then(() => true).catch(() => false);
      if (ok) break;
      if (attempt >= 3) throw new Error('login did not leave /login after 3 tries');
    }
    const q = new URLSearchParams({ step: '3', category: job.category, template: job.type, sample: 'starter' });
    const t0 = Date.now();
    await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'domcontentloaded' });
    if (!(await visible(page.locator('#builder-hero-title'), 30000))) { rec.studio = { ok: false, step: 'open', errors }; return null; }
    await page.waitForTimeout(800);
    rec.studio = { openMs: Date.now() - t0 };
    const notNow = page.getByRole('button', { name: 'Not now' });
    if (await visible(notNow, 500)) await notNow.click().catch(() => {});
    rec.studio.heroTitle = await page.locator('#builder-hero-title').inputValue();
    rec.studio.previewText = ((await page.locator('[data-testid="spotlight-preview-pane"], main').first().innerText().catch(() => '')) || '').length;
    rec.studio.addButtons = (await page.getByRole('button', { name: /^Add / }).allTextContents()).map((s) => s.trim());

    // 1. Publish straight away: Studio must stop on the sample details.
    const toasts = page.locator('[data-sonner-toast]');
    await page.getByRole('button', { name: 'Publish', exact: true }).first().click();
    await page.waitForTimeout(700);
    rec.studio.firstPublish = ((await toasts.allTextContents()).join(' | ') || '').slice(0, 300);

    // 2. Own name and contact details.
    await page.locator('#builder-hero-title').fill(`${job.type} ${tag}`);
    for (const el of await page.locator('input[id^="builder-"], textarea[id^="builder-"]').all()) {
      const v = (await el.inputValue().catch(() => '')).trim();
      if (Object.prototype.hasOwnProperty.call(PLACEHOLDERS, v)) await el.fill(PLACEHOLDERS[v]);
    }
    // 2b. Write over the template's example text (Studio marks it "Example text").
    rec.studio.exampleTextFilled = 0;
    for (const el of await page.locator('input[type="text"], input:not([type]), textarea').all()) {
      const v = (await el.inputValue().catch(() => '')).trim();
      if (/^Add\s/.test(v)) { await el.fill(ownText(v)).catch(() => {}); rec.studio.exampleTextFilled++; }
    }
    // 2c. Opening hours: take the usual hours offered.
    const useHours = page.getByRole('button', { name: 'Use these hours' });
    rec.studio.hoursSet = 0;
    while (await useHours.count()) { await useHours.first().click().catch(() => {}); rec.studio.hoursSet++; if (rec.studio.hoursSet > 3) break; }
    // 3. Remove the sample photos.
    let removed = 0;
    for (let guard = 0; guard < 80; guard++) {
      const badge = page.locator('[data-testid="sample-photo"]').first();
      if (!(await badge.count())) break;
      const btn = badge.locator('xpath=..').locator('button[aria-label^="Remove "]').first();
      if (!(await btn.count())) { rec.studio.photoWithoutRemove = true; break; }
      await btn.scrollIntoViewIfNeeded().catch(() => {});
      await btn.click();
      removed++;
    }
    rec.studio.photosRemoved = removed;
    rec.studio.samplePhotosLeft = await page.locator('[data-testid="sample-photo"]').count();

    // 4. Publish, confirm "Before you publish".
    await page.waitForTimeout(300);
    const before = (await toasts.allTextContents()).length;
    await page.getByRole('button', { name: 'Publish', exact: true }).first().click();
    const dlg = page.getByTestId('publish-checklist');
    page.waitForTimeout(1200).then(async () => { rec.studio.publishToast = ((await toasts.allTextContents().catch(() => [])).slice(before).join(' | ')).slice(0, 400); }).catch(() => {});
    const landed = page.waitForURL(/\/showrooms\/[0-9a-f-]{36}/, { timeout: 45000 }).then(() => 'site').catch(() => null);
    const asked = dlg.waitFor({ state: 'visible', timeout: 45000 }).then(() => 'checklist').catch(() => null);
    let where = await Promise.race([landed, asked]);
    if (where === 'checklist') {
      rec.studio.checklist = (await dlg.locator('label').allTextContents()).map((s) => s.trim().slice(0, 60));
      rec.studio.checklistPhrases = (await dlg.getByTestId('publish-checklist-phrases').textContent().catch(() => '')) || '';
      for (const box of await dlg.locator('input[type="checkbox"]').all()) if (!(await box.isChecked())) await box.check();
      await dlg.getByTestId('publish-checklist-confirm').click();
      where = await page.waitForURL(/\/showrooms\/[0-9a-f-]{36}/, { timeout: 45000 }).then(() => 'site').catch(() => null);
    }
    if (where !== 'site') {
      rec.studio.ok = false;
      rec.studio.step = 'publish';
      rec.studio.toasts = (await toasts.allTextContents()).slice(before).join(' | ').slice(0, 400);
      await page.screenshot({ path: path.join(OUT, 'shots', `${job.key}-studio-fail.jpg`), type: 'jpeg', quality: 50 });
      return null;
    }
    rec.studio.ok = true;
    const id = page.url().match(/\/showrooms\/([0-9a-f-]{36})/)[1];
    return id;
  } catch (e) {
    rec.studio = { ...(rec.studio || {}), ok: false, step: 'exception', error: String(e.message).slice(0, 300) };
    return null;
  } finally {
    rec.studio = { ...(rec.studio || {}), pageErrors: errors };
    await ctx.close();
  }
}

/* ───────────── Owner: API (Premium) ───────────── */
async function buildByApi(job, owner, rec) {
  // The owner sets their days and times (Studio refuses an empty Opening hours section).
  const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day, i) => ({ day, open: i < 6, from: '08:00', to: '18:00' }));
  const sections = ownerEdits(job.sections).map((s) => (s && s.type === 'hours' && !Array.isArray(s.openingHours) ? { ...s, openingHours: WEEK } : s));
  sections[0].title = `${job.type} ${tag}`;
  const res = await api(owner.user, 'POST', '/api/showrooms', {
    title: sections[0].title, category: job.category, business_id: owner.businessId, sections: JSON.stringify(sections), status: 'published',
    ...(typeof sections[0].heroBg === 'string' && /^#[0-9a-f]{6}$/i.test(sections[0].heroBg) ? { theme_color: sections[0].heroBg } : {}),
  });
  rec.studio = { ok: res.status === 201, via: 'api', status: res.status, error: res.body.error, detail: res.body.message || res.body.photos };
  return res.status === 201 ? res.body.id : null;
}

/* ───────────── Visitor ───────────── */
const SKIP = /^(Copy|Share|Save|Bookmark|Follow|Like|Close|Open menu|Menu|Search|Log ?in|Sign ?in|Sign up|Report|Previous|Next|Back|Not now|Enable|Show more|Show less|Read more|Dismiss|Page ?Guide|AI ?Assistant|Toggle|×|Continue as guest|Accept|Decline|Cookie)/i;

async function fillDialog(dlg, page, job) {
  const filled = [];
  // Choice chips (size, colour) are visually hidden radios: pick the first of each group by its label.
  for (const r of await dlg.locator('input[type="radio"]').all()) {
    const name = await r.getAttribute('name');
    if (name && !(await dlg.locator(`input[type="radio"][name="${name}"]:checked`).count())) {
      await r.check({ force: true }).catch(async () => { await r.evaluate((e) => e.labels?.[0]?.click()); });
      filled.push(`choice ${name}`);
    }
  }
  // "Pick what applies" groups (solar loads): tick the first when none is ticked.
  for (const fs of await dlg.locator('fieldset').all()) {
    const boxes = fs.locator('input[type="checkbox"]');
    if ((await boxes.count()) >= 3 && !(await fs.locator('input[type="checkbox"]:checked').count())) { await boxes.first().check({ force: true }).catch(() => {}); filled.push('first choice'); }
  }
  for (const el of await dlg.locator('input:visible, textarea:visible, select:visible').all()) {
    const tagName = await el.evaluate((e) => e.tagName.toLowerCase());
    const type = (await el.getAttribute('type')) || '';
    const label = ((await el.getAttribute('aria-label')) || (await el.evaluate((e) => (e.labels?.[0]?.textContent) || e.getAttribute('placeholder') || e.name || ''))).trim();
    const required = await el.evaluate((e) => e.required || e.getAttribute('aria-required') === 'true');
    try {
      if (tagName === 'select') {
        const cur = await el.inputValue();
        if (!cur) { const opts = await el.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean)); if (opts[0]) { await el.selectOption(opts[0]); filled.push(label); } }
        continue;
      }
      if (['hidden', 'file', 'submit', 'button', 'search', 'range'].includes(type)) continue;
      if (type === 'checkbox') { if ((required || /consent|agree|confirm|I am the|I have/i.test(label)) && !(await el.isChecked())) { await el.check({ force: true }).catch(() => {}); filled.push(label.slice(0, 40)); } continue; }
      if (type === 'radio') { const name = await el.getAttribute('name'); if (name && !(await dlg.locator(`input[name="${name}"]:checked`).count())) await el.check(); continue; }
      if (await el.isDisabled()) continue;
      if ((await el.inputValue()).trim()) continue;
      let v = 'Test details';
      if (type === 'email' || /e-?mail/i.test(label)) v = `guest-${tag}@example.test`;
      else if (type === 'tel' || /phone|whatsapp|mobile/i.test(label)) v = '+251911777000';
      else if (type === 'date' && /birth/i.test(label)) v = ymd(-6 * 365);
      else if (type === 'date') v = ymd(12);
      else if (type === 'datetime-local') v = `${ymd(12)}T10:00`;
      else if (type === 'time') v = '10:00';
      else if (type === 'number') { const min = await el.getAttribute('min'); v = String(Math.max(1, Number(min) || 1)); }
      else if (type === 'url') v = 'https://example.test/run300';
      else if (/name/i.test(label)) v = 'Guest Tester';
      else if (tagName === 'textarea') v = 'Test request from the 300-type run.';
      else if (/address|location|from|to|where|pick|drop/i.test(label)) v = 'Bole, Addis Ababa';
      else if (/age|how many|people|guests|quantity|qty|size|area|m²|kg|hectare/i.test(label)) v = '2';
      else if (!required && /code|gift|promo|coupon|track/i.test(label)) continue;
      await el.fill(v);
      filled.push(label.slice(0, 30));
    } catch { /* field not fillable */ }
  }
  return filled;
}

async function runDialog(page, job, posts) {
  const dlg = page.locator('[role="dialog"]:visible').last();
  const out = { title: ((await dlg.locator('h2, [role="heading"]').first().textContent().catch(() => '')) || '').trim().slice(0, 80), steps: [] };
  for (let step = 0; step < 7; step++) {
    if (!(await dlg.count())) break;
    // Times and days for bookings.
    const day = dlg.locator('[data-testid="slot-day"]');
    for (let d = 0; d < 7 && (await day.count()) && !(await dlg.locator('[data-testid="slot-list"] button:not([disabled])').count()); d++) {
      await day.nth(d).click().catch(() => {}); await page.waitForTimeout(400);
    }
    const slot = dlg.locator('[data-testid="slot-list"] button:not([disabled])').first();
    if (await slot.count()) await slot.click().catch(() => {});
    const filled = await fillDialog(dlg, page, job);
    const buttons = dlg.locator('button:visible:not([disabled])');
    const labels = (await buttons.allTextContents()).map((s) => s.trim());
    // The main action: the last button that is not close/cancel/back/minus/plus.
    let idx = -1;
    for (let i = labels.length - 1; i >= 0; i--) {
      if (labels[i] && !/^(Close|Cancel|Back|Not now|Remove|−|-|\+|×|Change|Edit)$/i.test(labels[i]) && !/^Copy/.test(labels[i])) { idx = i; break; }
    }
    if (idx < 0) { out.steps.push({ filled, stop: 'no action button', labels }); break; }
    const before = posts.length;
    await buttons.nth(idx).click().catch(() => {});
    await page.waitForTimeout(1300);
    out.steps.push({ filled, pressed: labels[idx].slice(0, 40), posts: posts.slice(before).map((p) => `${p.status} ${p.method} ${p.url}`) });
    const alerts = (await dlg.locator('[role="alert"]:visible, .text-destructive:visible').allTextContents().catch(() => [])).map((s) => s.trim()).filter(Boolean);
    if (alerts.length) out.steps[out.steps.length - 1].alerts = alerts.slice(0, 3).map((s) => s.slice(0, 160));
    if (posts.length > before && posts.slice(before).some((p) => p.method !== 'GET')) {
      out.text = ((await dlg.innerText().catch(() => '')) || '').replace(/\s+/g, ' ').slice(0, 240);
      break;
    }
  }
  return out;
}

async function visit(browser, job, slug, rec) {
  rec.visit = {};
  for (const width of [1440, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 375 ? 812 : 900 }, isMobile: width === 375, hasTouch: width === 375 });
    const page = await ctx.newPage();
    const errors = []; const consoleErrors = []; const posts = []; const failed = [];
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|images\.unsplash|favicon|Download the React DevTools|WebSocket|socket\.io/i.test(m.text())) consoleErrors.push(m.text().slice(0, 200)); });
    page.on('response', (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith('/api/') && !/\/_next\//.test(u.pathname)) {
        if (r.request().method() !== 'GET') posts.push({ method: r.request().method(), url: u.pathname.replace(/[0-9a-f-]{36}/g, ':id'), status: r.status() });
        else if (r.status() >= 500) failed.push(`${r.status()} ${u.pathname}`);
      }
    });
    const v = {};
    try {
      const res = await page.goto(`${WEB}/showroom/${slug}`, { waitUntil: 'networkidle', timeout: 60000 });
      v.status = res?.status();
      const guest = page.getByText('Continue as guest');
      if (await visible(guest, 1500)) await guest.click();
      await page.waitForTimeout(1200);
      v.sections = await page.locator('[id^="section-"]').count();
      v.overflow = await page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
      if (v.overflow > 1) {
        v.wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(e).position !== 'fixed')
          .slice(0, 4).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)} "${(e.textContent || '').trim().slice(0, 30)}"`));
      }
      const body = (await page.locator('body').innerText()) || '';
      v.badText = [...new Set((body.match(/\b(undefined|NaN|\[object Object\]|null ETB|ETB null|Invalid Date)\b/g) || []))];
      v.emptyHeadings = await page.$$eval('h1,h2,h3', (hs) => hs.filter((h) => !h.textContent.trim()).length);
      v.deadLinks = await page.$$eval('main a, [id^="section-"] a', (as) => as.filter((a) => { const h = a.getAttribute('href'); return h === null || h === '' || h === '#'; }).map((a) => (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 30)).slice(0, 5));
      v.tel = await page.locator('a[href^="tel:"]').count();
      v.wa = await page.locator('a[href*="wa.me"], a[href*="whatsapp"]').count();
      v.heroCta = await page.evaluate(() => {
        const a = document.querySelector('[id="section-0"] a[href^="#"]');
        if (!a) return null;
        const id = a.getAttribute('href').slice(1);
        return { href: a.getAttribute('href'), target: !!(id && document.getElementById(id)) };
      });
      await page.screenshot({ path: path.join(OUT, 'shots', `${job.key}-${width}.jpg`), type: 'jpeg', quality: 45, fullPage: width === 375 });

      if (width === 1440) {
        // Every distinct action button in the page's sections.
        const sectionsLoc = page.locator('[id^="section-"]');
        const seen = new Set();
        v.actions = [];
        const all = [];
        for (let s = 0; s < (await sectionsLoc.count()); s++) {
          const sec = sectionsLoc.nth(s);
          for (const b of await sec.locator('button:visible').all()) {
            const label = ((await b.innerText().catch(() => '')) || (await b.getAttribute('aria-label')) || '').trim().replace(/\s+/g, ' ');
            if (!label || SKIP.test(label) || SKIP.test((await b.getAttribute('aria-label')) || '') || label.length > 40) continue;
            const key = `${label}`;
            if (seen.has(key)) continue;
            seen.add(key);
            all.push({ s, label });
          }
        }
        v.buttons = all.map((a) => a.label);
        for (const a of all.slice(0, 14)) {
          const btn = sectionsLoc.nth(a.s).locator('button:visible').filter({ hasText: a.label }).first();
          if (!(await btn.count())) continue;
          const before = posts.length;
          const url0 = page.url();
          await btn.scrollIntoViewIfNeeded().catch(() => {});
          await btn.click({ timeout: 4000 }).catch(() => {});
          await page.waitForTimeout(900);
          const act = { label: a.label };
          // Menu basket: "Add" fills the basket; the basket bar opens the order sheet.
          const bar = page.getByTestId('menu-basket-bar');
          if (a.label === 'Add' && (await visible(bar, 1500))) { await bar.click().catch(() => {}); await page.waitForTimeout(800); act.basket = true; }
          if (page.url() !== url0) { act.navigated = page.url().replace(WEB, ''); await page.goto(url0, { waitUntil: 'networkidle' }); v.actions.push(act); continue; }
          if (await page.locator('[role="dialog"]:visible').count()) {
            Object.assign(act, await runDialog(page, job, posts));
            await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(300);
            if (await page.locator('[role="dialog"]:visible').count()) { await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(300); }
          } else {
            // Inline forms (quote, newsletter, apply): fill the form around the button and send.
            const form = btn.locator('xpath=ancestor::form[1]');
            if (await form.count()) {
              const filled = await fillDialog(form, page, job);
              const submit = form.locator('button[type="submit"]:visible').last();
              if (await submit.count()) { await submit.click().catch(() => {}); await page.waitForTimeout(1300); }
              act.form = { filled };
              const gap = ((await form.locator('[data-testid="form-missing"], [data-testid="quote-missing"]').first().textContent().catch(() => '')) || '').trim();
              if (gap) act.form.missing = gap;
              const alerts = (await form.locator('[role="alert"]:visible').allTextContents().catch(() => [])).map((s) => s.trim()).filter(Boolean);
              if (alerts.length) act.alerts = alerts.slice(0, 3);
            }
          }
          act.posts = posts.slice(before).map((p) => `${p.status} ${p.method} ${p.url}`);
          v.actions.push(act);
        }
        // Inline forms whose submit button was not pressed above.
        for (const form of await page.locator('[id^="section-"] form').all()) {
          const submit = form.locator('button[type="submit"]:visible').last();
          const label = ((await submit.innerText().catch(() => '')) || '').trim();
          if (!label || seen.has(label)) continue;
          seen.add(label);
          const before = posts.length;
          const filled = await fillDialog(form, page, job);
          await submit.click().catch(() => {}); await page.waitForTimeout(1300);
          v.actions.push({ label, form: { filled }, posts: posts.slice(before).map((p) => `${p.status} ${p.method} ${p.url}`) });
        }
      }
    } catch (e) {
      v.error = String(e.message).slice(0, 300);
    }
    v.pageErrors = [...new Set(errors)];
    v.consoleErrors = [...new Set(consoleErrors)].slice(0, 5);
    v.api5xx = failed;
    rec.visit[width] = v;
    await ctx.close();
  }
}

/* ───────────── Main ───────────── */
const samples = JSON.parse(fs.readFileSync(SAMPLES, 'utf8'))
  .filter((s) => `${s.category}|${s.type}|${s.sample}`.toLowerCase().includes(FILTER.toLowerCase()));
const jobs = samples.map((s) => ({ ...s, key: `${slugify(s.type)}-${s.sample}` }));
const outFile = path.join(OUT, 'results.jsonl');
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).key) : []);
const queue = jobs.filter((j) => !done.has(j.key));
console.log(`run ${tag}: ${queue.length} of ${jobs.length} sites to build`);

let finished = 0;
const crashed = (e) => /has been closed|Target crashed|browser has disconnected/i.test(String(e?.message ?? e));
const launch = () => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
// One browser per worker, started again after a crash; a job cut short by a crash is run again.
async function worker() {
  let browser = await launch();
  for (;;) {
    const job = queue.shift();
    if (!job) break;
    if (!browser.isConnected()) browser = await launch();
    const rec = { key: job.key, category: job.category, type: job.type, sample: job.sample, sections: job.keys, t: Date.now() };
    try {
      const owner = await makeOwner(job);
      rec.businessId = owner.businessId;
      const id = job.sample === 'starter' ? await buildInStudio(browser, job, owner, rec) : await buildByApi(job, owner, rec);
      if (id) {
        const { rows: [s] } = await pool.query('SELECT slug, status, sections FROM showrooms WHERE id=$1', [id]);
        rec.showroomId = id; rec.slug = s?.slug; rec.status = s?.status;
        const stored = typeof s?.sections === 'string' ? JSON.parse(s.sections) : s?.sections;
        rec.storedSections = Array.isArray(stored) ? stored.map((x) => x.type) : null;
        if (s?.status === 'published') await visit(browser, job, s.slug, rec);
        // What reached the owner.
        const { rows: [c] } = await pool.query(`SELECT (SELECT COUNT(*) FROM orders WHERE seller_id=$1)::int AS orders`, [owner.user.id]);
        rec.ownerReceived = c;
      }
    } catch (e) {
      rec.error = String(e.message).slice(0, 300);
    }
    const text = JSON.stringify(rec);
    if (!browser.isConnected() || crashed(rec.error) || /has been closed|Target crashed/.test(text)) {
      job.tries = (job.tries ?? 0) + 1;
      await browser.close().catch(() => {});
      browser = await launch();
      if (job.tries < 3) { queue.push(job); continue; }
      rec.crashed = true;
    }
    rec.ms = Date.now() - rec.t;
    fs.appendFileSync(outFile, JSON.stringify(rec) + '\n');
    finished++;
    if (finished % 10 === 0) console.log(`${finished} done (${queue.length} left)`);
  }
  await browser.close().catch(() => {});
}
await Promise.all(Array.from({ length: Number(WORKERS) }, worker));
await pool.end();
console.log('finished');
