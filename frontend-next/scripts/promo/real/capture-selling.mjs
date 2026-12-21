/**
 * Real screens for the feature clip "Selling tools" (scenes/selling.html),
 * LOCAL stack only. Abebe (seed.mjs: Abebe Store) adds products by scanning
 * their barcodes, gets a low-stock alert, makes a coupon that a customer
 * uses at checkout, reads his sales numbers, and sees the plans.
 * Each step saves stills to shots/f-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-selling.mjs
 *   node scripts/promo/real/capture-selling.mjs f-scan,f-stock   # only these
 * PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 *
 * Demo data added here (local database only, removed with the seeded users):
 * paid orders over the last 7 days and product views for the analytics page.
 * The AI description is not shown: its button only appears when an AI
 * provider is configured, and the clip does not fake its output.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages } from './images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const DEBUG = process.env.PROMO_DEBUG;

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();
const btn = (page, name, exact = true) => visible(page.getByRole('button', { name, exact }));
const scrollTo = async (page, loc, offset = 70) => {
  await loc.evaluate((el, off) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top - off); }, offset);
  await page.waitForTimeout(300);
};
const closeToasts = async (page) => {
  const x = page.getByRole('button', { name: /close toast/i });
  for (let k = await x.count(); k > 0; k -= 1) await x.first().click().catch(() => {});
};
async function step(name, user, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await cap.page(user);
  try {
    await fn(page, name);
    console.log(`ok   ${name}`);
  } catch (e) {
    const why = e.message.split('\n').filter((l) => /waiting for|Timeout|Error|Expected|locator/.test(l)).slice(0, 3).join(' | ');
    failed.push(`${name}: ${why}`);
    console.log(`FAIL ${name}: ${why}`);
    if (DEBUG) await page.screenshot({ path: path.join(DEBUG, `${name}-FAILED.png`) }).catch(() => {});
  } finally {
    await page.context().close();
  }
}
/** Types like a person, saving a still after each part. */
async function typeIn(page, S, base, loc, parts) {
  let text = '';
  for (const [i, part] of parts.entries()) {
    text += part;
    await loc.fill(text);
    await cap.snap(page, S, `${base}${i + 1}`, { wait: 120 });
  }
}
const productId = async (title) => (await d.pool.query(
  'SELECT id FROM products WHERE seller_id = $1 AND title = $2 LIMIT 1', [d.abebe.id, title])).rows[0].id;

try {
  // ── 1 · Scan many products: type a barcode (no camera on the capture computer), name, price, +1, Save all ──
  await step('f-scan', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/products/scan`, { waitUntil: 'networkidle' });
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('nb_quick_scan')).forEach((k) => localStorage.removeItem(k)));
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'type', btn(page, 'Type the number'), { scroll: false });
    await page.waitForTimeout(500);
    const code = visible(page.getByLabel('Barcode number'));
    await cap.mark(page, S, 'code', code, { scroll: false });
    await typeIn(page, S, 'code', code, ['629000', '1234564']);
    await cap.tap(page, S, 'find', btn(page, 'Find'), { scroll: false });
    const price = visible(page.getByPlaceholder('Add price'));
    await price.waitFor({ timeout: 20000 });
    await scrollTo(page, price, 300);
    await settle(page, 600);
    await cap.snap(page, S, 'b');
    const name = visible(page.getByLabel(/^Name for/));
    if (!(await name.inputValue())) {
      await cap.mark(page, S, 'name', name, { scroll: false });
      await typeIn(page, S, 'name', name, ['Shiro', ' powder (1 kg)']);
    }
    await cap.mark(page, S, 'price', price, { scroll: false });
    await typeIn(page, S, 'price', price, ['180']);
    const more = visible(page.getByRole('button', { name: /^(One )?more .*Shiro/i }));
    for (let k = 0; k < 4; k += 1) await cap.tap(page, S, 'more', more, { scroll: false });
    await page.waitForTimeout(400);
    await cap.snap(page, S, 'c');
    // Teff flour, which he already sells (its barcode is demo data): +1 to its stock.
    await d.pool.query("UPDATE products SET barcode = '6290009876544' WHERE id = $1", [d.teff]);
    await scrollTo(page, code, 300);
    await cap.mark(page, S, 'code2', code, { scroll: false });
    await typeIn(page, S, 'teff', code, ['6290009876544']);
    await cap.tap(page, S, 'find2', btn(page, 'Find'), { scroll: false });
    await visible(page.getByText(/Teff flour/)).waitFor({ timeout: 20000 });
    await settle(page, 800);
    await cap.snap(page, S, 'c2');
    await cap.tap(page, S, 'save', btn(page, /^Save all/, false), { scroll: false });
    await settle(page, 2500);
    await cap.snap(page, S, 'd');
  });

  // ── 2 · Low stock: Honey goes from 20 to 4, the bell says so, Inventory counts it ──
  await step('f-stock', d.abebe, async (page, S) => {
    const honey = await productId('Honey');
    await page.goto(`${WEB}/products/edit?id=${honey}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const stock = visible(page.locator('#product-stock'));
    await scrollTo(page, stock, 260);
    await cap.snap(page, S, 'a');
    await cap.mark(page, S, 'stock', stock, { scroll: false });
    await stock.fill('');
    await typeIn(page, S, 'stock', stock, ['4']);
    const up = btn(page, 'Update Product');
    await scrollTo(page, up, 420);
    await cap.snap(page, S, 'b');
    await cap.tap(page, S, 'update', up, { scroll: false });
    await settle(page, 2500);
    await closeToasts(page);
    await page.goto(`${WEB}/notifications`, { waitUntil: 'networkidle' });
    await settle(page, 1800);
    await cap.snap(page, S, 'c');
    await page.goto(`${WEB}/business/inventory`, { waitUntil: 'networkidle' });
    await settle(page, 1800);
    await cap.snap(page, S, 'd');
    const row = visible(page.getByText('Honey', { exact: true }));
    await scrollTo(page, row, 300);
    await cap.snap(page, S, 'e');
  });

  // ── 3 · A coupon: TEFF10, 10 % off ──
  await step('f-coupon', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/coupons`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'new', btn(page, /New Coupon/, false), { scroll: false });
    await page.waitForTimeout(700);
    const code = visible(page.getByPlaceholder('SAVE20'));
    await cap.mark(page, S, 'code', code, { scroll: false });
    await typeIn(page, S, 'code', code, ['TEFF', '10']);
    const value = visible(page.getByPlaceholder('20', { exact: true }));
    await cap.mark(page, S, 'value', value, { scroll: false });
    await typeIn(page, S, 'value', value, ['10']);
    const create = btn(page, 'Create');
    await create.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'b');
    await cap.tap(page, S, 'create', create, { scroll: false });
    await settle(page, 2000);
    await closeToasts(page);
    await cap.snap(page, S, 'c');
  });

  // ── 4 · Kebede uses the code at checkout ──
  await step('f-use', d.kebede, async (page, S) => {
    await page.goto(`${WEB}/products/${d.teff}`, { waitUntil: 'networkidle' });
    await settle(page, 1800);
    await cap.snap(page, S, 'a');
    const buy = visible(page.getByRole('button', { name: /^Buy now$/i }));
    await scrollTo(page, buy, 380);
    await cap.snap(page, S, 'a2');
    await cap.tap(page, S, 'buy', buy, { scroll: false });
    await page.waitForTimeout(1200);
    const box = visible(page.locator('#coupon'));
    await box.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'b', { wait: 600 });
    await cap.mark(page, S, 'code', box, { scroll: false });
    await typeIn(page, S, 'code', box, ['TEFF10']);
    await cap.tap(page, S, 'apply', btn(page, 'Apply'), { scroll: false });
    await page.getByTestId('coupon-applied').waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'c');
  });

  // ── 5 · His numbers: a week of demo sales and views ──
  await step('f-stats', d.abebe, async (page, S) => {
    const rows = await d.pool.query('SELECT id, title, price FROM products WHERE seller_id = $1', [d.abebe.id]);
    const store = d.store;
    const plan = [[6, 3, 'completed'], [6, 1, 'completed'], [5, 2, 'paid'], [4, 1, 'completed'], [4, 2, 'completed'], [3, 1, 'paid'],
      [2, 3, 'completed'], [2, 1, 'paid'], [1, 2, 'completed'], [1, 1, 'processing'], [0, 2, 'paid'], [0, 1, 'pending']];
    for (const [i, [daysAgo, qty, status]] of plan.entries()) {
      const p = rows.rows[i % rows.rows.length];
      await d.pool.query(
        `INSERT INTO orders (buyer_id, seller_id, product_id, product_title, quantity, unit_price, total_price, currency, status, business_id, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'ETB',$8,$9, NOW() - ($10 || ' days')::interval - ($11 || ' hours')::interval, NOW())`,
        [d.kebede.id, d.abebe.id, p.id, p.title, qty, p.price, Number(p.price) * qty, status, store, String(daysAgo), String(i % 9)]);
    }
    const views = { 'Teff flour (5 kg)': 214, Honey: 131, 'Berbere spice': 96 };
    for (const [title, n] of Object.entries(views)) await d.pool.query('UPDATE products SET view_count = $1 WHERE seller_id = $2 AND title = $3', [n, d.abebe.id, title]);
    await page.goto(`${WEB}/analytics`, { waitUntil: 'networkidle' });
    await settle(page, 2500);
    await cap.snap(page, S, 'a');
    await cap.snap(page, S, 'full', { full: true, maxH: 4000 });
    await smoothScroll(page, 560, 400);
    await settle(page, 800);
    await cap.snap(page, S, 'b');
  });

  // ── 6 · The plans: free to start ──
  await step('f-plans', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/business/subscription`, { waitUntil: 'networkidle' });
    await settle(page, 2000);
    await cap.snap(page, S, 'a');
    await cap.snap(page, S, 'full', { full: true, maxH: 4000 });
  });
} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
