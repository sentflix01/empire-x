/**
 * Real screens for video 2, "For business owners" (scenes/owner.html), LOCAL
 * stack only. Abebe (seed.mjs: Abebe Store, with products) learns what a
 * template is, builds his store's website from scratch part by part, changes
 * the published site (edit, add, move, delete, Update), adds a second
 * business (Abebe Café) with a menu website, switches between the two, and
 * sells (an order, the price, the payment that came straight to him).
 * Each step saves stills to shots/o-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-owner.mjs
 *   node scripts/promo/real/capture-owner.mjs o2-tpl,o2-build   # only these
 * Later steps use what earlier ones made (o2-edit needs o2-build's site), so
 * run the steps they need with them. PROMO_DEBUG=<folder> keeps a screenshot
 * of a step that fails.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages, IMG_FILE } from './images.mjs';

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
const tab = (page, name) => visible(page.getByRole('tab', { name }));
/** Scrolls the nearest scrolling box (page or panel) so `loc` starts `off` px from the top of the screen. */
const into = (loc, off = 160) => loc.evaluate((el, off) => {
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  const dy = el.getBoundingClientRect().top - off;
  if (box) box.scrollBy(0, dy); else window.scrollBy(0, dy);
}, off).then(() => new Promise((r) => setTimeout(r, 350)));
const toTop = (page) => page.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
const scrollTo = async (page, loc, offset = 70) => {
  await loc.evaluate((el, off) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top - off); }, offset);
  await page.waitForTimeout(300);
};
/** Closes the small notes ("Draft saved") that can sit over a button. */
const closeToasts = async (page) => {
  const x = page.getByRole('button', { name: /close toast/i });
  for (let k = await x.count(); k > 0; k -= 1) await x.first().click().catch(() => {});
};
/** Computer + tablet + phone screenshots of one site on a 720×1280 still (devices.webp). */
async function deviceStill(dir, phoneFile) {
  const { execFileSync } = await import('node:child_process');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xeef2f7:s=720x1280',
    '-i', path.join(dir, 'pc.png'), '-i', path.join(dir, 'tab.png'), '-i', path.join(dir, phoneFile), '-filter_complex',
    '[1]scale=660:-1,pad=iw+16:ih+16:8:8:0x1f2937[pc];[2]scale=330:-1,pad=iw+16:ih+16:8:8:0x1f2937[tb];[3]scale=232:-1,pad=iw+12:ih+24:6:12:0x1f2937[ph];'
    + '[0][pc]overlay=22:120[a];[a][tb]overlay=40:600[b];[b][ph]overlay=420:690',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', path.join(dir, 'devices.webp')]);
  fs.rmSync(path.join(dir, 'pc.png')); fs.rmSync(path.join(dir, 'tab.png'));
}
async function step(name, user, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await cap.page(user);
  try {
    await fn(page, name);
    console.log(`ok   ${name}`);
  } catch (e) {
    failed.push(`${name}: ${e.message.split('\n')[0]}`);
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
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
/** In the Studio: Sections → find → Add <label>; stills `${n}0` (found) and `${n}` (added). */
async function addPart(page, S, n, label) {
  const find = visible(page.getByPlaceholder(/Find a section/));
  await find.fill('');
  await into(find, 380);
  await cap.mark(page, S, `find${n}`, find, { scroll: false });
  await find.pressSequentially(label.split(' ')[0] === 'How' ? 'pay' : label.toLowerCase().split(' ')[0], { delay: 40 });
  await page.waitForTimeout(500);
  const add = visible(page.getByRole('button', { name: `Add ${label}`, exact: true }));
  await add.scrollIntoViewIfNeeded();
  await cap.snap(page, S, `${n}0`, { wait: 300 });
  await cap.tap(page, S, `add${n}`, add, { scroll: false });
  await page.waitForTimeout(800);
  await cap.snap(page, S, n, { wait: 400 });
}
/** The "Before you publish" window: tick each topic, then confirm (stills `${base}1`, `${base}2`). */
async function checklist(page, S, base) {
  const list = page.getByRole('list', { name: 'Topics to confirm' });
  if (!(await list.waitFor({ timeout: 12000 }).then(() => true, () => false))) return false;
  await cap.snap(page, S, `${base}1`, { wait: 700 });
  const boxes = list.getByRole('checkbox');
  for (let k = 0, n = await boxes.count(); k < n; k += 1) {
    const box = boxes.nth(k);
    await box.scrollIntoViewIfNeeded();
    await cap.tap(page, S, `${base}t${k + 1}`, box, { scroll: false });
    await page.waitForTimeout(250);
  }
  const ok = page.getByTestId('publish-checklist-confirm');
  await ok.scrollIntoViewIfNeeded();
  await cap.snap(page, S, `${base}2`, { wait: 500 });
  await cap.tap(page, S, `${base}ok`, ok, { scroll: false });
  return true;
}
const liveOf = async (owner, title) => (await d.pool.query(
  "SELECT id, slug FROM showrooms WHERE owner_id = $1 AND status = 'published' AND ($2::text IS NULL OR title = $2) ORDER BY created_at DESC LIMIT 1", [owner.id, title ?? null])).rows[0];
const CATEGORY = (c) => `${WEB}/showroom/create?step=2&category=${encodeURIComponent(c).replace(/%20/g, '+')}`;

try {
  // ── 1 · What a template is: a ready page, its parts shown as tabs on the card ──
  await step('o2-tpl', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'a', { wait: 500 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'b');
    const cat = visible(page.getByRole('button', { name: /^Business & Commerce/ }));
    await cap.tap(page, S, 'cat', cat, { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'c');
    // Many ready-made templates: scroll the list.
    // The list scrolls inside its own box, not the window: find that box.
    const box = await page.getByTestId('template-tile').first().evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 40) { p.setAttribute('data-promo-scroll', ''); return true; }
      }
      return false;
    });
    for (const n of ['c2', 'c3']) {
      await smoothScroll(page, 420, 700, box ? '[data-promo-scroll]' : null);
      await settle(page, 800);
      await cap.snap(page, S, n);
    }
    // The grocery template's card: its tabs are the parts of its page.
    const name = visible(page.getByRole('button', { name: /^Supermarket & Grocery/ }));
    const tile = page.getByTestId('template-tile').filter({ hasText: 'Supermarket & Grocery' }).first();
    await tile.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(800);
    const tabs = tile.getByRole('tab');
    await tabs.first().evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.snap(page, S, 'd0', { wait: 600 });
    const n = Math.min(await tabs.count(), 3);
    for (let k = 1; k < n; k += 1) {
      await cap.tap(page, S, `tab${k}`, tabs.nth(k), { scroll: false });
      await cap.snap(page, S, `d${k}`, { wait: 700 });
    }
    await tabs.first().tap();
    await page.waitForTimeout(500);
    await cap.tap(page, S, 'tpl', name, { scroll: false });
    await settle(page, 2000);
    const go = visible(page.getByRole('button', { name: 'Customize Starter' }));
    await go.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 120));
    await cap.snap(page, S, 'e', { wait: 600 });
    await cap.tap(page, S, 'go', go, { scroll: false });
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2500);
    await tab(page, 'Preview').click().catch(() => {});
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'f', { wait: 600 });
  });

  // ── 2 · Make it yours, right on the page ──
  /** Taps `target` on the Live preview, types `parts` over it (a still after each), Enter keeps it. */
  async function typeOver(page, S, base, target, parts) {
    await touch(page, S, base, target);
    const box = visible(page.getByTestId('inline-text-editor').or(page.getByTestId('inline-detail-editor')));
    await box.waitFor({ timeout: 10000 });
    await page.keyboard.press('ControlOrMeta+A');
    await cap.snap(page, S, `${base}0`, { wait: 300 });
    for (const [i, part] of parts.entries()) {
      await page.keyboard.type(part, { delay: 25 });
      await cap.snap(page, S, `${base}${i + 1}`, { wait: 150 });
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
  }
  /** "Change photo: <label>" on the Live preview → his own picture → a still before and after. */
  async function photo(page, S, base, label, img) {
    const change = visible(page.getByRole('button', { name: `Change photo: ${label}` }));
    await change.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, `${base}0`, { wait: 300 });
    const b = await cap.mark(page, S, base, change, { scroll: false });
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)]);
    await chooser.setFiles(IMG_FILE(img));
    await page.waitForTimeout(2500);
    await closeToasts(page);
    await cap.snap(page, S, `${base}1`, { wait: 800 });
  }
  /** Records where `loc` is and taps that point with a finger (the page's own overlays may cover it). */
  async function touch(page, S, name, loc) {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
    const b = await cap.mark(page, S, name, loc, { scroll: false });
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  }
  /** Section toolbar → "Add a section below <after>" → find <label> → add it. */
  async function addBelow(page, S, base, after, find, label) {
    const plus = visible(page.getByRole('button', { name: `Add a section below ${after}` }));
    await cap.tap(page, S, `${base}plus`, plus, { scroll: false });
    const pick = page.getByRole('dialog').filter({ hasText: `Add below ${after}` });
    await pick.waitFor({ timeout: 10000 });
    await cap.snap(page, S, `${base}0`, { wait: 400 });
    await pick.getByRole('searchbox').or(pick.getByRole('textbox')).first().pressSequentially(find, { delay: 40 });
    await page.waitForTimeout(400);
    const opt = visible(pick.getByRole('button', { name: new RegExp(`^(Add )?${label}`) }).or(pick.getByRole('menuitem', { name: new RegExp(`^${label}`) })).or(pick.getByRole('option', { name: new RegExp(`^${label}`) })));
    await cap.snap(page, S, `${base}1`, { wait: 300 });
    await cap.tap(page, S, `${base}add`, opt, { scroll: false });
    await page.waitForTimeout(1000);
  }
  /** Selects a section on the page (a tap on its top), so its tools show. */
  async function choose(page, S, name, key, y = 30) {
    const sec = page.locator(`[data-preview-section=${key}]`).first();
    await sec.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await page.waitForTimeout(400);
    const b = await sec.boundingBox();
    // A tap on the section's own background (its left margin, below its toolbar)
    // chooses it. Links such as the contact email span from x 20, so stay left of them.
    const at = [10, Math.round(Math.min(b.y + b.height - 12, b.y + Math.max(y, 90)))];
    (cap.taps[S] ||= {})[name] = at;
    await page.touchscreen.tap(...at);
    await page.waitForTimeout(700);
    // If the tap opened a typing box after all, close it without saving.
    if (await visible(page.getByTestId('inline-text-editor').or(page.getByTestId('inline-detail-editor'))).count()) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
    return sec;
  }

  await step('o2-build', d.abebe, async (page, S) => {
    // The grocery template again, then everything is changed on the page itself.
    await page.goto(CATEGORY('Business & Commerce'), { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await visible(page.getByRole('button', { name: /^Supermarket & Grocery/ })).click();
    await settle(page, 1500);
    await visible(page.getByRole('button', { name: 'Customize Starter' })).click();
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await tab(page, 'Preview').click().catch(() => {});
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'a', { wait: 500 });
    console.log('  sections:', await page.locator('[data-preview-section]').evaluateAll((e) => e.map((x) => x.getAttribute('data-preview-section'))).then((a) => a.join(',')));
    // The name and the line under it: tap the words, type.
    const hero = await choose(page, S, 'hero', 'hero', 40);
    await cap.snap(page, S, 'b', { wait: 400 });
    await typeOver(page, S, 'name', visible(hero.locator('[data-inline-field=title]')), ['Abebe', ' Store']);
    await typeOver(page, S, 'line', visible(hero.locator('[data-inline-field=subtitle]')), ['Fresh teff,', ' honey and spices']);
    await cap.snap(page, S, 'c', { wait: 500 });
    // Things you sell: change a price, rename one, delete one.
    const items = page.locator('[data-preview-section=items]').first();
    await items.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -120));
    await page.waitForTimeout(500);
    await cap.snap(page, S, 'd', { wait: 400 });
    await typeOver(page, S, 'price1', visible(items.getByText(/ETB$/).first()), ['450', ' ETB']);
    await typeOver(page, S, 'item2', visible(items.locator('h3').nth(1)), ['Honey', ' (1 kg)']);
    // Its short line still describes the cooking oil it was: his own words.
    await typeOver(page, S, 'desc2', visible(items.getByText('Sunflower', { exact: true }).first()), ['Pure,', ' from Gojjam']);
    await typeOver(page, S, 'price2', visible(items.getByText(/ETB$/).nth(1)), ['300', ' ETB']);
    const third = (await items.locator('h3').nth(2).innerText()).trim();
    await items.locator('h3').nth(2).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await items.locator('h3').nth(2).tap();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const del = visible(page.getByRole('button', { name: `Delete ${third}`, exact: true }));
    await cap.snap(page, S, 'e0', { wait: 400 });
    await cap.tap(page, S, 'delItem', del, { scroll: false });
    const sure = visible(page.getByRole('button', { name: /^(Delete item|Delete|Remove)$/ }));
    await sure.waitFor({ timeout: 8000 });
    await cap.snap(page, S, 'e1', { wait: 400 });
    await cap.tap(page, S, 'delOk', sure, { scroll: false });
    await cap.snap(page, S, 'e', { wait: 700 });
    // His own photos: the template's are samples, and Publish refuses them.
    await choose(page, S, 'items2', 'items', 20);
    await photo(page, S, 'p1', 'Teff flour 5 kg', 'teff');
    await photo(page, S, 'p2', 'Honey (1 kg)', 'honey');
    await choose(page, S, 'hero2', 'hero', 20);
    await photo(page, S, 'p3', 'Background photo', 'store');
    // A new part, added right where it goes: a video under the things you sell.
    await choose(page, S, 'items', 'items', 20);
    const itemsLabel = (await page.locator('[data-preview-section=items] [data-preview-toolbar]').first().getAttribute('aria-label').catch(() => null))?.replace(/ section tools$/, '') ?? 'Things you sell';
    await addBelow(page, S, 'f', itemsLabel, 'video', 'Video');
    await cap.snap(page, S, 'g', { wait: 700 });
    const video = page.locator('[data-preview-section=video]').first();
    console.log('  video chips:', await video.locator('[data-add-word],[data-inline-detail]').evaluateAll((e) => e.map((x) => x.getAttribute('data-add-word') || x.getAttribute('data-inline-detail'))).then((a) => a.join(',')));
    await typeOver(page, S, 'vtitle', visible(video.locator('[data-add-word=vidTitle]').or(video.locator('[data-inline-field=vidTitle]'))), ['From our farm', ' to your table']);
    // The link itself: the section's pencil opens its own short form.
    const vLabel0 = (await video.locator('[data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await cap.tap(page, S, 'vedit', visible(page.getByRole('button', { name: `Edit ${vLabel0}`, exact: true })), { scroll: false });
    const vid = visible(page.getByPlaceholder('https://youtu.be/…'));
    await vid.waitFor({ timeout: 10000 });
    await cap.mark(page, S, 'video', vid, { scroll: false });
    await cap.snap(page, S, 'video0', { wait: 400 });
    await vid.fill(d.VIDEO);
    await cap.snap(page, S, 'video1', { wait: 800 });
    const close = page.getByRole('button', { name: /Close the section form|Show form|Close/ }).filter({ visible: true }).first();
    if (await close.count()) await close.tap().catch(() => {}); else await page.keyboard.press('Escape');
    await tab(page, 'Preview').click().catch(() => {});
    await page.waitForTimeout(900);
    await video.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await cap.snap(page, S, 'h', { wait: 1500 });
    // His own address, phone, email and WhatsApp: the sample ones must go before Publish.
    const contact = await choose(page, S, 'contact', 'contact', 60);
    await cap.snap(page, S, 'j0', { wait: 400 });
    for (const [key, base, parts] of [
      ['location', 'loc', ['Bole,', ' Addis Ababa']],
      ['phone', 'tel', ['+251 911', ' 223 344']],
      ['email', 'mail', ['abebe.store', '@example.com']],
      ['whatsapp', 'wa', ['+251 911 223 344']],
    ]) {
      const el = visible(contact.locator(`[data-inline-detail=${key}]`).or(contact.locator(`[data-inline-field=${key}]`)));
      await typeOver(page, S, base, el, parts);
    }
    await typeOver(page, S, 'hours', visible(contact.locator('[data-add-word=hours]')), ['Every day', ' 8:00–20:00']);
    await cap.snap(page, S, 'j', { wait: 600 });
    // A part he does not need: remove it.
    const keys = await page.locator('[data-preview-section]').evaluateAll((e) => e.map((x) => x.getAttribute('data-preview-section')));
    const drop = keys.find((k) => k === 'delivery') ?? keys.find((k) => !['hero', 'items', 'video', 'contact', 'social', 'payment_info', 'hours'].includes(k));
    if (drop) {
      await choose(page, S, 'drop', drop, 20);
      const label = (await page.locator(`[data-preview-section=${drop}] [data-preview-toolbar]`).first().getAttribute('aria-label')).replace(/ section tools$/, '');
      await cap.snap(page, S, 'i0', { wait: 400 });
      await cap.tap(page, S, 'remove', visible(page.getByRole('button', { name: `Remove ${label}`, exact: true })), { scroll: false });
      const ok = visible(page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Remove', exact: true }));
      await cap.snap(page, S, 'i1', { wait: 400 });
      await cap.tap(page, S, 'removeOk', ok, { scroll: false });
      await cap.snap(page, S, 'i', { wait: 700 });
      await closeToasts(page);
    }
    // Colour, then Publish.
    await toTop(page);
    const style = btn(page, 'Style: colours and lettering');
    await cap.tap(page, S, 'style', style, { scroll: false });
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'k');
    const green = visible(page.getByRole('button', { name: 'Colour 4', exact: true }));
    await cap.tap(page, S, 'green', green, { scroll: false });
    await page.waitForTimeout(700);
    await cap.snap(page, S, 'l');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'm');
    await closeToasts(page);
    const pub = btn(page, 'Publish');
    await cap.tap(page, S, 'publish', pub, { scroll: false });
    if (!(await checklist(page, S, 'n'))) {
      // No checklist: the Studio refused to publish. Say why (its own message).
      const said = (await page.locator('[data-sonner-toast], [role=alert]').allInnerTexts()).join(' | ');
      if (said) throw new Error(`Publish refused: ${said.slice(0, 300)}`);
    }
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'o', { wait: 300 });
    // What a visitor sees: the whole page (tall), and on a computer and a tablet.
    const live = await liveOf(d.abebe);
    await d.pool.query("UPDATE showrooms SET title = 'Abebe Store' WHERE id = $1 AND (title IS NULL OR title <> 'Abebe Store')", [live.id]).catch(() => {});
    const url = `${WEB}/showroom/${live.slug}`;
    const visit = await cap.page(d.hanna);
    await visit.goto(url, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    await cap.snap(visit, S, 'x');
    for (let i = 0; i < 8; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
    for (const [n, w, h] of [['pc', 1280, 800], ['tab', 820, 1180]]) {
      const p2 = await cap.page(d.hanna, { viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
      await p2.goto(url, { waitUntil: 'networkidle' });
      await settle(p2, 1500);
      await p2.screenshot({ path: path.join(SHOTS, S, `${n}.png`) });
      await p2.context().close();
    }
    await deviceStill(path.join(SHOTS, S), 'x.webp');
  });

  // ── 3 · Change the live website, on the page: no code ──
  await step('o2-edit', d.abebe, async (page, S) => {
    const live = await liveOf(d.abebe);
    await page.goto(`${WEB}/showrooms/${live.id}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'edit', btn(page, 'Edit'), { scroll: false });
    await visible(page.getByRole('button', { name: 'Update' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await tab(page, 'Preview').click().catch(() => {});
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'b0', { wait: 400 });
    // A new price for honey: tap it, type.
    const items = page.locator('[data-preview-section=items]').first();
    await items.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -120));
    await page.waitForTimeout(500);
    await cap.snap(page, S, 'b', { wait: 400 });
    await typeOver(page, S, 'price', visible(items.getByText(/ETB$/).nth(1)), ['280', ' ETB']);
    await cap.snap(page, S, 'b2', { wait: 500 });
    // One item is sold out this week: its own settings.
    const first = (await items.locator('h3').first().innerText()).trim();
    await items.locator('h3').first().tap();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await cap.tap(page, S, 'itemSet', visible(page.getByRole('button', { name: `Settings for ${first}`, exact: true })), { scroll: false });
    const sheet = visible(page.getByRole('dialog', { name: `Settings: ${first}` }));
    await sheet.waitFor({ timeout: 10000 });
    await cap.snap(page, S, 'c0', { wait: 500 });
    const avail = sheet.getByLabel('Availability');
    await cap.mark(page, S, 'avail', avail, { scroll: false });
    await avail.selectOption('soldout');
    await cap.snap(page, S, 'c1', { wait: 500 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await cap.snap(page, S, 'c', { wait: 500 });
    // Add Today's offer under the top of the page, and write it.
    await toTop(page);
    await choose(page, S, 'hero', 'hero', 40);
    const heroLabel = (await page.locator('[data-preview-section=hero] [data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await addBelow(page, S, 'd', heroLabel, 'offer', "Today's offer");
    await cap.snap(page, S, 'd', { wait: 700 });
    const offer = page.locator('[data-preview-section=offer]').first();
    console.log('  offer chips:', await offer.locator('[data-add-word],[data-inline-field]').evaluateAll((e) => e.map((x) => x.getAttribute('data-add-word') || x.getAttribute('data-inline-field'))).then((a) => a.join(',')));
    const words = visible(offer.locator('[data-add-word]').or(offer.locator('[data-inline-field]')).first());
    await typeOver(page, S, 'e', words, ['Honey', ' 20% off', ' this week']);
    await cap.snap(page, S, 'e', { wait: 600 });
    // Move the video up, above the things he sells.
    const vid = await choose(page, S, 'video', 'video', 20);
    const vLabel = (await vid.locator('[data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await cap.snap(page, S, 'f0', { wait: 400 });
    await cap.tap(page, S, 'up', visible(page.getByRole('button', { name: `Move ${vLabel} up`, exact: true })), { scroll: false });
    await page.waitForTimeout(700);
    await vid.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -150));
    await cap.snap(page, S, 'f', { wait: 600 });
    // Update: live at once.
    await toTop(page);
    await cap.snap(page, S, 'h', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'update', btn(page, 'Update'), { scroll: false });
    await checklist(page, S, 'i');
    await page.waitForURL(/\/showrooms\/[^/]+$/, { timeout: 40000 });
    await cap.snap(page, S, 'j', { wait: 300 });
    const visit = await cap.page(d.hanna);
    await visit.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    for (let i = 0; i < 8; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
  });
  // ── 4 · A second business: Abebe Café, with a menu website ──
  await step('o-second', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const add = visible(page.locator('a[href="/business/create"]'));
    await add.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 300));
    await cap.snap(page, S, 'a', { wait: 500 });
    await cap.tap(page, S, 'add', add, { scroll: false });
    await page.waitForURL(/\/business\/create/, { timeout: 30000 });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const files = page.locator('input[type=file]');
    await cap.mark(page, S, 'logo', visible(page.getByText('Upload logo')), { scroll: false });
    await files.nth(0).setInputFiles(IMG_FILE('cafe'));
    await cap.mark(page, S, 'cover', visible(page.getByText('Upload cover')), { scroll: false });
    await files.nth(1).setInputFiles(IMG_FILE('macchiato'));
    await page.getByText(/Uploading/).waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
    await cap.snap(page, S, 'c', { wait: 1500 });
    const name = visible(page.getByPlaceholder("e.g. Abebe's Coffee Shop"));
    await cap.mark(page, S, 'name', name, { scroll: false });
    await name.fill('Abebe Café');
    await visible(page.getByPlaceholder('What does your business do?')).fill('Coffee, tea and snacks, next to Abebe Store.');
    await cap.snap(page, S, 'd', { wait: 400 });
    const type = visible(page.getByPlaceholder(/Search: e\.g\./));
    await type.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.mark(page, S, 'type', type, { scroll: false });
    await type.pressSequentially('cafe', { delay: 60 });
    await settle(page, 900);
    await cap.snap(page, S, 'e');
    const opt = visible(page.getByText('Lounge & Café'));
    await cap.tap(page, S, 'pick', opt, { scroll: false });
    await cap.snap(page, S, 'f', { wait: 700 });
    const phone = visible(page.getByLabel('Contact Phone'));
    await phone.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 280));
    await cap.mark(page, S, 'phone', phone, { scroll: false });
    await phone.fill('0911 223 355');
    await visible(page.getByPlaceholder('Your city or area')).fill('Bole, Addis Ababa');
    const mine = visible(page.getByRole('button', { name: /my location/i }));
    await mine.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 440));
    await cap.tap(page, S, 'pin', mine, { scroll: false });
    await cap.snap(page, S, 'g', { wait: 2500 });
    const create = btn(page, 'Create Business');
    await create.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 420));
    await cap.tap(page, S, 'create', create, { scroll: false });
    await page.waitForURL((u) => !u.pathname.includes('/business/create'), { timeout: 30000 });
    await cap.snap(page, S, 'h', { wait: 2000 });
  });

  await step('o-cafe', d.abebe, async (page, S) => {
    // Her profile shows both businesses; the café is chosen. Build its website.
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const chip = visible(page.getByRole('button', { name: /Abebe Café/ }).or(page.getByRole('link', { name: /Abebe Café/ })));
    await chip.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 400 });
    await cap.tap(page, S, 'chip', chip, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'c', { wait: 400 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'd');
    const cat = visible(page.getByRole('button', { name: /^Food & Beverage/ }));
    await cap.tap(page, S, 'cat', cat, { scroll: false });
    await settle(page, 1800);
    await cap.snap(page, S, 'e');
    await cap.tap(page, S, 'scratch', visible(page.getByRole('button', { name: /^Start from scratch/ })), { scroll: false });
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'f');
    await cap.tap(page, S, 'sections', tab(page, 'Sections'), { scroll: false });
    await page.waitForTimeout(800);
    await toTop(page);
    // A café's blank page already has a Menu part (and Today's offer); show the list.
    await cap.snap(page, S, 'g', { wait: 400 });
    // Like every website part above the free plan, the café needs a plan to publish; the
    // demo gives it Premium, as the seed does for the other demo shops.
    await d.pool.query(
      `INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end)
       SELECT id,'premium','active',NOW(),NOW()+INTERVAL '30 days' FROM businesses b
       WHERE owner_id = $1 AND business_name = 'Abebe Café' AND NOT EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id)`, [d.abebe.id]);
    await cap.tap(page, S, 'edit', tab(page, 'Edit'), { scroll: false });
    await page.waitForTimeout(900);
    await toTop(page);
    const name = visible(page.getByLabel('Business name'));
    await into(name, 380);
    await cap.mark(page, S, 'name', name, { scroll: false });
    await name.fill('Abebe Café');
    await visible(page.getByLabel('One line about you')).fill('Coffee, tea and fresh sambusa');
    await cap.snap(page, S, 'h', { wait: 600 });
    const addDish = visible(page.getByRole('button', { name: /^Add dish$/ }));
    for (const [k, [group, what, price]] of [['Hot drinks', 'Macchiato', '60 ETB'], ['Hot drinks', 'Spiced tea', '40 ETB'], ['Snacks', 'Sambusa', '50 ETB']].entries()) {
      await into(addDish, 470);
      await cap.mark(page, S, `dish${k + 1}`, addDish, { scroll: false });
      await cap.snap(page, S, `i${k + 1}0`, { wait: 300 });
      await addDish.click();
      await page.waitForTimeout(600);
      const nm = page.locator('[id^="dishes-"][id$="-name"]').last();
      await into(nm, 300);
      await page.locator('[id^="dishes-"][id$="-category"]').last().fill(group);
      await nm.fill(what);
      await page.locator('[id^="dishes-"][id$="-price"]').last().fill(price);
      await cap.snap(page, S, `i${k + 1}`, { wait: 600 });
    }
    await cap.tap(page, S, 'preview', tab(page, 'Preview'), { scroll: false });
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'j', { wait: 600 });
    await closeToasts(page);
    await cap.tap(page, S, 'publish', btn(page, 'Publish'), { scroll: false });
    // Two businesses: the Studio may ask which one this website is for.
    const which = page.getByRole('dialog').filter({ hasText: /Which business|Choose which Business/i });
    if (await which.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await cap.snap(page, S, 'k0', { wait: 400 });
      await cap.tap(page, S, 'which', visible(which.getByText('Abebe Café')), { scroll: false });
      await page.waitForTimeout(500);
      const go = visible(which.getByRole('button', { name: /Publish|Continue|Use/ }));
      await cap.tap(page, S, 'whichOk', go, { scroll: false });
    }
    await checklist(page, S, 'k');
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'l', { wait: 300 });
    const live = await liveOf(d.abebe, 'Abebe Café');
    const visit = await cap.page(d.hanna);
    await visit.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    for (let i = 0; i < 6; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
  });

  // ── 4 (v2, 21 Dec 2026) · The café's menu website, made on the Live preview ──
  await step('o2-cafe', d.abebe, async (page, S) => {
    // His profile shows both businesses; the café is chosen. Build its website.
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const chip = visible(page.getByRole('button', { name: /Abebe Café/ }).or(page.getByRole('link', { name: /Abebe Café/ })));
    await chip.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 400 });
    await cap.tap(page, S, 'chip', chip, { scroll: false });
    await settle(page, 1500);
    const build = visible(page.getByRole('link', { name: /Showroom Studio|Build/ }).or(page.getByRole('button', { name: /Showroom Studio|Build/ })));
    await build.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 380));
    await cap.snap(page, S, 'b', { wait: 400 });
    await cap.tap(page, S, 'build', build, { scroll: false });
    await page.waitForURL(/\/showroom\/create/, { timeout: 30000 });
    await settle(page, 2000);
    await cap.snap(page, S, 'c');
    await cap.tap(page, S, 'cat', visible(page.getByRole('button', { name: /^Food & Beverage/ })), { scroll: false });
    await settle(page, 2000);
    await cap.snap(page, S, 'd');
    // A ready-made café page: the Coffee Shop template.
    // (Match the card by its title: other cards mention "Coffee Shop" in their contact strip.)
    const tile = page.getByTestId('template-tile').filter({ has: page.getByRole('button', { name: /^Coffee Shop/ }) }).first();
    await tile.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -60));
    await page.waitForTimeout(800);
    await cap.snap(page, S, 'e0', { wait: 400 });
    await cap.tap(page, S, 'tpl', visible(page.getByRole('button', { name: /^Coffee Shop/ })), { scroll: false });
    await settle(page, 2000);
    const go = visible(page.getByRole('button', { name: /^Customize/ }));
    await go.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 120));
    await cap.snap(page, S, 'e', { wait: 600 });
    await cap.tap(page, S, 'go', go, { scroll: false });
    await visible(page.getByRole('button', { name: 'Publish' })).waitFor({ timeout: 30000 });
    await settle(page, 2500);
    await tab(page, 'Preview').click().catch(() => {});
    await settle(page, 1200);
    await toTop(page);
    await cap.snap(page, S, 'f', { wait: 600 });
    // The name and the line under it: tap the words, type.
    const hero = await choose(page, S, 'hero', 'hero', 40);
    await typeOver(page, S, 'name', visible(hero.locator('[data-inline-field=title]')), ['Abebe', ' Café']);
    await typeOver(page, S, 'line', visible(hero.locator('[data-inline-field=subtitle]')), ['Macchiato, tea', ' and fresh sambusa']);
    await cap.snap(page, S, 'g', { wait: 500 });
    // The menu: a new price, a dish renamed, one more dish.
    const menu = await choose(page, S, 'menu', 'menu', 20);
    await cap.snap(page, S, 'h', { wait: 400 });
    console.log('  menu buttons:', (await page.locator('[data-preview-section=menu]').first().getByRole('button').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label') || x.textContent.trim().slice(0, 25)))).join(' | '));
    await typeOver(page, S, 'price1', visible(menu.locator('[data-inline-field="dishes.0.price"]')), ['60', ' ETB']);
    // (A chosen dish shows its tools over its price, so the price is typed first and
    // the choice is closed between the two.)
    let u = 0;
    const unselect = async () => { await page.keyboard.press('Escape'); await choose(page, S, `menuAgain${u++}`, 'menu', 20); };
    await unselect();
    await typeOver(page, S, 'price5', visible(menu.locator('[data-inline-field="dishes.4.price"]')), ['50', ' ETB']);
    await unselect();
    await typeOver(page, S, 'dish5', visible(menu.locator('[data-inline-field="dishes.4.name"]')), ['Sambusa']);
    await unselect();
    await cap.snap(page, S, 'i', { wait: 500 });
    // One more dish: Add dish, then its name and price.
    const add = visible(page.getByRole('button', { name: 'Add dish', exact: true }));
    await add.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'j0', { wait: 300 });
    await cap.tap(page, S, 'addDish', add, { scroll: false });
    await page.waitForTimeout(1000);
    await cap.snap(page, S, 'j1', { wait: 400 });
    // The new dish's short form: its group, name and price.
    const nm = page.locator('[id^="dishes-"][id$="-name"]').last();
    await nm.waitFor({ timeout: 10000 });
    await page.locator('[id^="dishes-"][id$="-category"]').last().fill('Coffee');
    await cap.mark(page, S, 'newName', nm, { scroll: false });
    await nm.pressSequentially('Spiced tea', { delay: 40 });
    await page.locator('[id^="dishes-"][id$="-price"]').last().fill('40 ETB');
    await cap.snap(page, S, 'j2', { wait: 500 });
    await cap.tap(page, S, 'back', tab(page, 'Preview'), { scroll: false });
    await page.waitForTimeout(900);
    const tea = visible(menu.getByText('Spiced tea', { exact: true }));
    await tea.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'j', { wait: 600 });
    // His own photos: the template's are samples, and Publish refuses them.
    for (const [k, label, img] of [['p1', 'Macchiato', 'macchiato'], ['p2', 'Cappuccino', 'coffee'], ['p3', 'Black coffee', 'coffeebeans'],
      ['p4', 'Chechebsa', 'breakfast'], ['p5', 'Sambusa', 'bread']]) {
      await photo(page, S, k, label, img);
    }
    await choose(page, S, 'hero2', 'hero', 20);
    await photo(page, S, 'p6', 'Background photo', 'cafe');
    // The gallery, "Our food": his own photos in place of the samples.
    await choose(page, S, 'gallery', 'gallery', 20);
    await cap.snap(page, S, 'k0', { wait: 400 });
    const gLabels = await page.locator('[data-preview-section=gallery]').first().getByRole('button', { name: /^Change photo: / })
      .evaluateAll((e) => e.map((x) => x.getAttribute('aria-label').replace(/^Change photo: /, '')));
    console.log('  gallery photos:', gLabels.join(' | '));
    const pics = ['macchiato', 'coffee', 'bread', 'breakfast', 'cafe', 'coffeebeans', 'cake'];
    for (const [k, label] of gLabels.entries()) await photo(page, S, `g${k + 1}`, label, pics[k % pics.length]);
    await page.locator('[data-preview-section=gallery]').first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -120));
    await cap.snap(page, S, 'k', { wait: 700 });
    // Opening hours: one tap fills in the usual hours.
    await choose(page, S, 'hours', 'hours', 20);
    await cap.snap(page, S, 'h20', { wait: 400 });
    const hLabel = (await page.locator('[data-preview-section=hours] [data-preview-toolbar]').first().getAttribute('aria-label')).replace(/ section tools$/, '');
    await cap.tap(page, S, 'hEdit', visible(page.getByRole('button', { name: `Edit ${hLabel}`, exact: true })), { scroll: false });
    const usual = visible(page.getByRole('button', { name: /Use these hours/ }));
    await usual.waitFor({ timeout: 10000 });
    await usual.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'h21', { wait: 400 });
    await cap.tap(page, S, 'usual', usual, { scroll: false });
    await page.waitForTimeout(900);
    await cap.snap(page, S, 'h22', { wait: 400 });
    await cap.tap(page, S, 'hBack', tab(page, 'Preview'), { scroll: false });
    await page.waitForTimeout(900);
    await closeToasts(page);
    await page.locator('[data-preview-section=hours]').first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'h2', { wait: 500 });
    // The café's own address, phone, email and WhatsApp.
    const contact = await choose(page, S, 'contact', 'contact', 60);
    await cap.snap(page, S, 'l0', { wait: 400 });
    for (const [key, base, parts] of [
      ['location', 'loc', ['Bole,', ' Addis Ababa']],
      ['phone', 'tel', ['+251 911', ' 223 355']],
      ['email', 'mail', ['abebe.cafe', '@example.com']],
      ['whatsapp', 'wa', ['+251 911 223 355']],
    ]) {
      const el = contact.locator(`[data-inline-detail=${key}]`).or(contact.locator(`[data-inline-field=${key}]`)).or(contact.locator(`[data-add-word=${key}]`));
      if (await el.count()) await typeOver(page, S, base, visible(el), parts);
      else console.log('  no contact field', key);
    }
    await cap.snap(page, S, 'l', { wait: 600 });
    // Like every website part above the free plan, the café needs a plan to publish; the
    // demo gives it Premium, as the seed does for the other demo shops (DECISIONS 2026-12-14).
    await d.pool.query(
      `INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end)
       SELECT id,'premium','active',NOW(),NOW()+INTERVAL '30 days' FROM businesses b
       WHERE owner_id = $1 AND business_name = 'Abebe Café' AND NOT EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id)`, [d.abebe.id]);
    // Publish: two businesses, so the Studio asks which one this website is for.
    await toTop(page);
    await closeToasts(page);
    await cap.snap(page, S, 'm', { wait: 400 });
    await cap.tap(page, S, 'publish', btn(page, 'Publish'), { scroll: false });
    const which = page.getByRole('dialog').filter({ hasText: /Which business|Choose which Business/i });
    if (await which.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await cap.snap(page, S, 'n0', { wait: 400 });
      await cap.tap(page, S, 'which', visible(which.getByText('Abebe Café')), { scroll: false });
      await page.waitForTimeout(500);
      await cap.tap(page, S, 'whichOk', visible(which.getByRole('button', { name: /Publish|Continue|Use/ })), { scroll: false });
    }
    if (!(await checklist(page, S, 'n'))) {
      const said = (await page.locator('[data-sonner-toast], [role=alert]').allInnerTexts()).join(' | ');
      if (said) throw new Error(`Publish refused: ${said.slice(0, 300)}`);
    }
    await page.waitForURL(/\/showrooms\//, { timeout: 40000 });
    await cap.snap(page, S, 'o', { wait: 300 });
    // What a visitor sees.
    const live = await liveOf(d.abebe, 'Abebe Café');
    const visit = await cap.page(d.hanna);
    await visit.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(visit, 1500);
    await cap.snap(visit, S, 'x');
    const vm = visit.locator('text=Menu').first();
    await vm.evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {});
    await visit.evaluate(() => window.scrollBy(0, -80));
    await cap.snap(visit, S, 'y', { wait: 800 });
    for (let i = 0; i < 6; i++) { await smoothScroll(visit, 600, 250); await settle(visit, 300); }
    await visit.evaluate(() => window.scrollTo(0, 0));
    await cap.snap(visit, S, 'site', { full: true, wait: 1200 });
    await visit.context().close();
  });

  // ── 5 · Switch between the two; both in the Business feed ──
  await step('o-switch', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/profile?view=business`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const store = visible(page.getByRole('button', { name: /Abebe Store/ }).or(page.getByRole('link', { name: /Abebe Store/ })));
    await store.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 260));
    await cap.snap(page, S, 'a', { wait: 400 });
    await cap.tap(page, S, 'store', store, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const cafe = visible(page.getByRole('button', { name: /Abebe Café/ }).or(page.getByRole('link', { name: /Abebe Café/ })));
    await cap.tap(page, S, 'cafe', cafe, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    // Hanna's Business feed, newest first: both are there.
    const feed = await cap.page(d.hanna);
    await feed.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await visible(feed.getByRole('tab', { name: /Business/ })).dispatchEvent('click');
    await settle(feed, 1500);
    const sorts = feed.getByRole('group', { name: 'Sort businesses' });
    await sorts.getByRole('button', { name: 'Near you', pressed: true }).waitFor({ timeout: 20000 }).catch(() => {});
    await settle(feed, 2000);
    await sorts.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 160));
    await cap.snap(feed, S, 'd', { wait: 1000 });
    await cap.tap(feed, S, 'newest', visible(sorts.getByRole('button', { name: 'Newest' })), { scroll: false });
    await settle(feed, 2500);
    await cap.snap(feed, S, 'e', { wait: 800 });
    await smoothScroll(feed, 420, 700);
    await cap.snap(feed, S, 'f', { wait: 1500 });
    await smoothScroll(feed, 420, 700);
    await cap.snap(feed, S, 'g', { wait: 1500 });
    await feed.context().close();
  });

  // ── 6 · Selling: an order comes in; the price; the payment came straight to him ──
  await step('o-buy', d.kebede, async (page, S) => {
    const live = await liveOf(d.abebe, 'Abebe Store');
    await page.goto(`${WEB}/showroom/${live.slug}`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const buy = visible(page.getByRole('button', { name: 'Buy Now' }));
    await scrollTo(page, buy, 330);
    await cap.snap(page, S, 'a');
    await cap.tap(page, S, 'buy', buy, { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'b');
    const go = visible(page.getByRole('button', { name: 'Continue' }));
    await cap.tap(page, S, 'continue', go, { scroll: false });
    await settle(page, 1500);
    await page.locator('#buyer-phone').fill('+251 912 345 678');
    await page.locator('#buyer-email').fill('kebede@example.com');
    await page.locator('#buyer-address').fill('Bole, near the bank');
    await page.locator('#buyer-notes').fill('Please deliver tomorrow morning. Thank you!');
    const send = visible(page.getByRole('button', { name: 'Send request' }));
    await send.scrollIntoViewIfNeeded();
    await cap.snap(page, S, 'c', { wait: 600 });
    await cap.tap(page, S, 'send', send, { scroll: false });
    await visible(page.getByText('Request sent')).waitFor({ timeout: 15000 });
    await cap.snap(page, S, 'd', { wait: 900 });
  });
  await step('o-sell', d.abebe, async (page, S) => {
    await page.goto(`${WEB}/feed`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const bell = visible(page.getByRole('link', { name: /Notifications/ }).or(page.getByRole('button', { name: /Notifications/ })));
    await cap.snap(page, S, 'a', { wait: 600 });
    await cap.tap(page, S, 'bell', bell, { scroll: false });
    await settle(page, 1800);
    await cap.snap(page, S, 'b');
    await page.goto(`${WEB}/orders`, { waitUntil: 'networkidle' });
    await settle(page, 1500);
    await cap.snap(page, S, 'c0');
    await cap.tap(page, S, 'sales', visible(page.getByText('My Sales', { exact: true })), { scroll: false });
    await settle(page, 1500);
    await cap.snap(page, S, 'c');
    const ok = visible(page.getByRole('button', { name: 'Confirm at this price' }));
    await scrollTo(page, ok, 420);
    const price = visible(page.getByPlaceholder(/Price per item/));
    await cap.mark(page, S, 'priceBox', price, { scroll: false });
    await cap.snap(page, S, 'd0', { wait: 300 });
    await price.pressSequentially('450', { delay: 40 });
    await cap.snap(page, S, 'd', { wait: 500 });
    await cap.tap(page, S, 'price', ok, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'e');
    // Kebede pays Abebe by telebirr and taps "I've paid" on his order page.
    await d.pool.query(`UPDATE orders SET status = 'payment_reported' WHERE buyer_id = $1`, [d.kebede.id]);
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 1500);
    const paid = visible(page.getByRole('button', { name: 'Confirm payment received' }));
    await scrollTo(page, paid, 420);
    await cap.snap(page, S, 'f');
    await cap.tap(page, S, 'paid', paid, { scroll: false });
    await settle(page, 1200);
    await cap.snap(page, S, 'g', { wait: 300 });
  });
} finally {
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
