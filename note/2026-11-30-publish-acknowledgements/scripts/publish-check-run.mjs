/**
 * Browser check of "Before you publish" (owner decision 29 Nov 2026) on the
 * local stack: wording warnings while typing, the checklist dialog on
 * Publish, publishing after confirming, the Edit Business note and the guide
 * pages. Local DATABASE_URL only. Usage:
 *   source ~/.nodbusiness-local/env.sh
 *   PUB_CHROMIUM=/opt/pw-browsers/chromium node note/2026-11-30-publish-acknowledgements/scripts/publish-check-run.mjs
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

const WEB = 'http://localhost:3002';
const OUT = path.join(root, 'note/2026-11-30-publish-acknowledgements/evidence');
if (!process.env.DATABASE_URL || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) throw new Error('Local DATABASE_URL required');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tag = crypto.randomBytes(3).toString('hex');
const PASSWORD = `Audit-${crypto.randomBytes(9).toString('hex')}`;
const results = [];
const note = (check, value, detail = '') => { results.push({ check, value, detail: String(detail).slice(0, 300) }); console.log(value === true ? 'ok  ' : value === false ? 'FAIL' : '    ', check, detail ? `(${String(detail).slice(0, 120)})` : ''); };
const visible = (loc, ms = 8000) => loc.first().waitFor({ state: 'visible', timeout: ms }).then(() => true).catch(() => false);

const hash = await bcrypt.hash(PASSWORD, 10);
const { rows: [u] } = await pool.query(
  `INSERT INTO users (email, password_hash, full_name, provider, is_verified, is_demo, is_seed) VALUES ($1,$2,'PA owner','local',TRUE,FALSE,FALSE) RETURNING id, email`,
  [`pa-owner-${tag}@example.test`, hash]);
await pool.query(`INSERT INTO user_profiles (user_id, display_name, has_business_profile) VALUES ($1,'PA owner',TRUE)`, [u.id]);
const { rows: [b] } = await pool.query(
  `INSERT INTO businesses (owner_id, business_name, business_category, business_main_category, business_subcategory, business_type, visibility,
                           business_contact_phone, business_contact_email, business_address)
   VALUES ($1,$2,'service','Beauty & Personal Care','hair-barber','Hair Salon','public','+251911000400','hello@example.test','Bole, Addis Ababa') RETURNING id`,
  [u.id, `Selam Salon ${tag}`]);
await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);

const browser = await chromium.launch(process.env.PUB_CHROMIUM ? { executablePath: process.env.PUB_CHROMIUM } : {});
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel(/email/i).first().fill(u.email);
  await page.getByLabel(/^password/i).first().fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((x) => !x.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});

  // 1. Studio: a warning while typing, never blocking.
  const q = new URLSearchParams({ step: '3', category: 'Beauty & Personal Care', template: 'Hair Salon', sample: 'starter' });
  await page.goto(`${WEB}/showroom/create?${q}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const name = page.getByLabel('Business name').first();
  note('Studio shows the Business name field', await visible(name));
  await name.fill(`Selam Salon ${tag}`);
  note('no warning for ordinary wording', !(await visible(page.getByTestId('wording-warning'), 1500)));
  await name.fill(`The No. 1 salon in Bole ${tag}`);
  const warn = page.getByTestId('wording-warning');
  note('warning while typing "No. 1"', await visible(warn), await warn.first().textContent().catch(() => ''));
  note('warning links to the guide', (await warn.first().locator('a').getAttribute('href').catch(() => '')) === '/guide/honest-advertising');
  await warn.first().scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: path.join(OUT, 'studio-warning-1440.png') });

  // Salon services in the preview: a request, never "Buy Now" (follow-up 1 Dec 2026).
  const preview = page.locator('main');
  note('Studio preview: salon services do not say "Buy Now"', (await preview.getByRole('button', { name: 'Buy Now', exact: true }).count()) === 0);
  note('Studio preview: priced salon services say "Request"', (await preview.getByRole('button', { name: 'Request', exact: true }).count()) > 0);

  // Replace the sample contact details, as Studio asks before any publish.
  for (const [label, value] of [['Address or landmark', 'Bole, Addis Ababa'], ['Phone', '+251911000400'], ['Email', 'hello@example.test'], ['WhatsApp number', '+251911000400']]) {
    const f = page.getByLabel(label, { exact: true });
    for (let i = 0; i < await f.count(); i++) await f.nth(i).fill(value);
  }

  // 2. Publish → "Before you publish".
  const calls = [];
  page.on('response', (r) => { if (/\/api\/(showrooms|businesses)/.test(r.url()) && r.request().method() !== 'GET') calls.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`); });
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.waitForTimeout(1500);
  note('Publish asks the server first and gets 409 acknowledgement_required', calls.some((c) => / 409$/.test(c)), calls.join(', '));
  const dialog = page.getByTestId('publish-checklist');
  const opened = await visible(dialog, 15000);
  note('Publish opens "Before you publish"', opened, opened ? '' : ((await page.locator('[data-sonner-toast]').allTextContents().catch(() => [])).join(' | ') || page.url()));
  if (!opened) { await page.screenshot({ path: path.join(OUT, 'publish-debug.png') }); throw new Error('dialog did not open'); }
  const boxes = dialog.locator('input[type=checkbox]');
  const count = await boxes.count();
  const labels = await dialog.locator('label').allTextContents();
  note('topics listed', count > 0, labels.join(' · '));
  note('includes "You are responsible for your website"', labels.includes('You are responsible for your website'));
  note('includes "Honest advertising and claims" (from the wording)', labels.includes('Honest advertising and claims'));
  note('wording reminder in the dialog', await visible(page.getByTestId('publish-checklist-phrases'), 2000));
  const links = await dialog.getByText('Read the guide').count();
  note('a guide link per topic', links === count, `${links} links, ${count} topics`);
  const confirm = page.getByTestId('publish-checklist-confirm');
  note('confirm disabled until every topic is ticked', await confirm.isDisabled());
  const { rows: [draft] } = await pool.query(`SELECT status FROM showrooms WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 1`, [u.id]);
  note('site kept as a draft while unconfirmed', draft?.status === 'draft', draft?.status);
  await page.screenshot({ path: path.join(OUT, 'publish-dialog-1440.png') });

  // The guide opens in a new tab.
  const [guideTab] = await Promise.all([ctx.waitForEvent('page'), dialog.getByText('Read the guide').first().click()]);
  await guideTab.waitForLoadState('networkidle');
  note('guide page opens in a new tab', /\/guide\//.test(guideTab.url()), guideTab.url());
  note('guide page shows the draft status', ((await guideTab.getByTestId('guide-status').textContent().catch(() => '')) || '').includes('awaiting legal review'));
  await guideTab.close();

  for (let i = 0; i < count; i++) await boxes.nth(i).check();
  note('confirm enabled after ticking all', await confirm.isEnabled());
  await confirm.click();
  await page.waitForURL(/\/showrooms\/[0-9a-f-]{36}/, { timeout: 20000 }).catch(() => {});
  note('site published after confirming', /\/showrooms\/[0-9a-f-]{36}/.test(page.url()), page.url());
  const { rows: acks } = await pool.query(`SELECT topic, guide_version, user_id FROM publish_acknowledgements WHERE business_id=$1`, [b.id]);
  note('confirmations stored per topic, version and owner', acks.length === count && acks.every((a) => a.guide_version >= 1 && a.user_id === u.id), acks.map((a) => a.topic).join(', '));
  const { rows: [live] } = await pool.query(`SELECT status FROM showrooms WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 1`, [u.id]);
  const { rows: [{ n }] } = await pool.query(`SELECT COUNT(*)::int AS n FROM showrooms WHERE owner_id=$1`, [u.id]);
  note('one site, now published (no duplicate)', live?.status === 'published' && n === 1, `${live?.status}, ${n} site(s)`);

  // The live site as a visitor: no "Buy Now" on salon services.
  const { rows: [{ slug }] } = await pool.query(`SELECT slug FROM showrooms WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 1`, [u.id]);
  const guest = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const gp = await guest.newPage();
  gp.on('pageerror', (e) => errors.push(e.message));
  await gp.goto(`${WEB}/showroom/${slug}`, { waitUntil: 'networkidle' });
  await gp.getByText(/Continue as guest/).first().click({ timeout: 5000 }).catch(() => {});
  await gp.waitForTimeout(1500);
  note('live salon: services do not say "Buy Now"', (await gp.getByRole('button', { name: 'Buy Now', exact: true }).count()) === 0);
  note('live salon: priced services say "Request"', (await gp.getByRole('button', { name: 'Request', exact: true }).count()) > 0);
  await gp.screenshot({ path: path.join(OUT, 'live-salon-services-375.png'), fullPage: true });

  // 3. Phone width: the dialog fits.
  const phone = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const pp = await phone.newPage();
  pp.on('pageerror', (e) => errors.push(e.message));
  await pp.goto(`${WEB}/guide`, { waitUntil: 'networkidle' });
  note('guide index loads without signing in', await visible(pp.getByTestId('guide-index')));
  note('guide index: no sideways scroll at 375 px', await pp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await pp.screenshot({ path: path.join(OUT, 'guide-index-375.png'), fullPage: true });
  await pp.goto(`${WEB}/guide/alcohol`, { waitUntil: 'networkidle' });
  note('guide page lists official sources', (await pp.getByTestId('guide-sources').locator('a').count()) > 0);
  note('guide page: no sideways scroll at 375 px', await pp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await pp.screenshot({ path: path.join(OUT, 'guide-alcohol-375.png'), fullPage: true });
  const r = await pp.goto(`${WEB}/guide/not-a-page`);
  note('unknown guide page is 404', r?.status() === 404, r?.status());

  // 4. Edit Business: rules for a sensitive type.
  await page.goto(`${WEB}/business/edit?id=${b.id}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const rules = page.getByTestId('business-type-rules');
  const ruleText = (await rules.first().textContent().catch(() => '')) || '';
  note('Edit Business: no note for a hair salon (no sensitive type)', !(await visible(rules, 1500)), ruleText);
  await pool.query(`UPDATE businesses SET business_type='Weight Loss', business_subcategory=NULL WHERE id=$1`, [b.id]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const shown = await visible(rules, 5000);
  note('Edit Business: Weight Loss shows its rules with guide links', shown, (await rules.first().textContent().catch(() => '')) || '');
  if (shown) { await rules.first().scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(OUT, 'edit-business-rules-1440.png') }); }

  note('page errors', errors.length, errors.join(' | '));
} catch (e) {
  note('run crashed', false, e.message);
} finally {
  await browser.close();
  await pool.query(`DELETE FROM users WHERE id=$1`, [u.id]).catch(() => {});
  await pool.end();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
}
