/**
 * Real screens for the feature clip "More kinds of business" (scenes/kinds.html),
 * LOCAL stack only: a customer books a tour, enrols in a class, hires a car,
 * buys a gift card, asks for a quote and applies for a job, each on that
 * business's own website.
 * Each step saves stills to shots/k-<step>/ and the taps to shots/taps.{json,js}.
 *
 * Usage (from frontend-next/, after `source ~/.nodbusiness-local/env.sh`):
 *   node scripts/promo/real/capture-kinds.mjs
 *   node scripts/promo/real/capture-kinds.mjs k-tour,k-job   # only these
 * PROMO_DEBUG=<folder> keeps a screenshot of a step that fails.
 *
 * Seeded here, on top of seed.mjs (all fictional, deleted again by cleanup(),
 * which removes the seed's people and everything they own): Simien Trek Tours
 * (Meron), Bole Language School (Hanna), Addis Car Hire (Abebe) and Tsehay
 * Architects (Samuel), each with a published website; a gift card on Sara
 * Bakery's website and a job on Dawit Fashion's. Kebede is the customer.
 *
 * Every tap is measured on the still the video shows when the finger taps
 * (spot(): scroll, save the still, then measure), as in capture-start.mjs v3.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { capture, WEB, settle, SHOTS, smoothScroll } from './lib.mjs';
import { seed } from './seed.mjs';
import { makeImages, IMG } from './images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const DEBUG = process.env.PROMO_DEBUG;

await makeImages(chromium);
const d = await seed();
const cap = await capture();
const failed = [];
const visible = (loc) => loc.filter({ visible: true }).first();

async function step(name, open, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  fs.rmSync(path.join(SHOTS, name), { recursive: true, force: true });
  delete cap.taps[name];
  const page = await open();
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
/** Scrolls `loc` into view, saves the still the video shows, then records where `loc` is on it. */
async function spot(page, S, still, name, loc, block = 'center') {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  await loc.evaluate((el, block) => el.scrollIntoView({ block }), block);
  await page.waitForTimeout(400);
  await cap.snap(page, S, still, { wait: 300 });
  return cap.mark(page, S, name, loc, { scroll: false });
}
/** spot(), then a finger tap at that point. */
async function spotTap(page, S, still, name, loc, block = 'center') {
  const b = await spot(page, S, still, name, loc, block);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}
/** Lists the visible buttons and links (PROMO_DEBUG), to find a control's real name. */
async function controls(page, label) {
  if (!DEBUG) return;
  const names = await page.locator('button,a,[role=menuitem],[role=option],[role=radio]').filter({ visible: true })
    .evaluateAll((e) => e.map((x) => (x.getAttribute('aria-label') || x.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean));
  console.log(`  ${label}: ${names.join(' | ')}`);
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

// ── Seeded here: one business per kind, each with a published website ──
const q = (sql, args) => d.pool.query(sql, args);
const HERE = { lat: 8.9956, lng: 38.7869 };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
async function business(owner, name, category, description, color, km, bearing) {
  const lat = HERE.lat + (km / 111) * Math.cos(bearing), lng = HERE.lng + (km / 111) * Math.sin(bearing);
  const { rows: [b] } = await q(
    `INSERT INTO businesses (owner_id,business_name,business_category,business_description,visibility,business_theme_color,latitude,longitude,business_address)
     VALUES ($1,$2,$3,$4,'public',$5,$6,$7,'Bole, Addis Ababa') RETURNING id`, [owner.id, name, category, description, color, lat, lng]);
  await q(`INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
  await q(`INSERT INTO business_payment_accounts (business_id,method,provider_name,account_name,account_number,instructions,is_active,sort_order)
     VALUES ($1,'mobile_money','telebirr',$2,'0900 000 000','Demo account for the promo video.',TRUE,0)`, [b.id, `${name} (demo)`]);
  return b.id;
}
async function site(owner, bizId, title, description, category, color, sections, cover) {
  return (await q(
    `INSERT INTO showrooms (owner_id,business_id,title,description,category,sections,status,slug,theme_color,cover_image)
     VALUES ($1,$2,$3,$4,$5,$6,'published',$7,$8,$9) RETURNING id, slug`,
    [owner.id, bizId, title, description, category, JSON.stringify(sections), `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.tag}`, color, IMG(cover)])).rows[0];
}
const hero = (title, subtitle, a, b) => ({ type: 'hero', title, subtitle, heroBg: a, heroBg2: b });
const person = (name) => d.people.find(([u]) => u.name === name)[0];

// Tours: Meron's trekking company, a 3-day Simien trek with two departures.
const tourBiz = await business(d.meron, 'Simien Trek Tours', 'Hospitality & Tourism', 'Guided treks in the Simien Mountains.', '#15803d', 1.2, 0.4);
const { rows: [trek] } = await q(`INSERT INTO tours (business_id,name,description,itinerary,included,days,price_per_person,photo_url)
  VALUES ($1,'Simien Mountains trek','Walk with a local guide and see the gelada monkeys.','Day 1: Debark to Sankaber. Day 2: Geech. Day 3: Chenek and back.','Guide, scout, camping and meals',3,6500,$2) RETURNING id`, [tourBiz, IMG('simien')]);
await q(`INSERT INTO tour_departures (tour_id,start_date,seats) VALUES ($1,$2,12),($1,$3,12)`, [trek.id, day(9), day(23)]);
const tourSite = await site(d.meron, tourBiz, 'Simien Trek Tours', 'Guided treks in the Simien Mountains.', 'Hospitality & Tourism', '#15803d', [
  hero('Simien Trek Tours', 'Guided treks in the Simien Mountains', '#15803d', '#14532d'),
  { type: 'tours', toursTitle: 'Our tours', toursDesc: 'Pick a date and book your seats.' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Mon–Sat 8:00–18:00' },
], 'trek');

// Classes: Hanna's language school, an English class starting soon.
const schoolBiz = await business(d.hanna, 'Bole Language School', 'Education', 'English and French classes for adults.', '#1d4ed8', 0.8, 1.1);
await q(`INSERT INTO classes (business_id,name,description,starts_on,schedule_text,weeks,price,capacity)
  VALUES ($1,'Spoken English, beginners','Speak with confidence at work and when you travel.',$2,'Mon and Wed, 18:00–19:30',8,2400,20)`, [schoolBiz, day(12)]);
const schoolSite = await site(d.hanna, schoolBiz, 'Bole Language School', 'English and French classes for adults.', 'Education', '#1d4ed8', [
  hero('Bole Language School', 'English and French classes for adults', '#1d4ed8', '#1e3a8a'),
  { type: 'classes', classesTitle: 'Classes', classesDesc: 'Enrol online. A full class takes a waiting list.' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Mon–Fri 8:00–20:00' },
], 'classroom');

// Rentals: Abebe's car hire, two cars by the day.
const carBiz = await business(d.abebe, 'Addis Car Hire', 'Transport & Logistics', 'Cars by the day, with or without a driver.', '#0f766e', 1.5, 2.0);
await q(`INSERT INTO room_types (business_id,kind,name,description,photo_url,price_per_night,max_guests,units,self_drive,driver_price_per_day,deposit_amount)
  VALUES ($1,'vehicle','Toyota Land Cruiser','4x4, 7 seats, automatic.',$2,4500,7,2,TRUE,1200,10000),
         ($1,'vehicle','Toyota Hiace','Minibus, 12 seats.',$3,3800,12,1,FALSE,1000,NULL)`, [carBiz, IMG('car1'), IMG('car2')]);
const carSite = await site(d.abebe, carBiz, 'Addis Car Hire', 'Cars by the day, with or without a driver.', 'Transport & Logistics', '#0f766e', [
  hero('Addis Car Hire', 'Cars by the day, with or without a driver', '#0f766e', '#134e4a'),
  { type: 'rentals', rentalsTitle: 'Our cars', rentalsDesc: 'Choose your dates.', rentalPolicy: 'A deposit is paid at pick-up and returned when the car comes back.' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Every day 7:00–21:00' },
], 'car1');

// Gift cards: Sara Bakery (seed.mjs) sells a 500 Birr gift card.
await q(`INSERT INTO gift_offers (business_id,kind,name,description,price,value) VALUES ($1,'gift_card','Gift card 500 Birr','For bread, cakes and coffee.',500,500)`, [d.bakery]);
await q(`UPDATE showrooms SET sections = (sections::jsonb || $2::jsonb)::text WHERE id = $1`, [d.bakerySite.id, JSON.stringify([{ type: 'gift_cards', giftTitle: 'Gift cards', giftDesc: 'A treat for someone you love.' }])]);

// Quotes: Samuel's architects, a quote request with services to pick from.
const samuel = person('Samuel Bekele');
const archBiz = await business(samuel, 'Tsehay Architects', 'Professional Services', 'Homes and shops, designed and built right.', '#b45309', 2.0, 3.0);
const archSite = await site(samuel, archBiz, 'Tsehay Architects', 'Homes and shops, designed and built right.', 'Professional Services', '#b45309', [
  hero('Tsehay Architects', 'Homes and shops, designed and built right', '#b45309', '#78350f'),
  { type: 'quote_request', quoteTitle: 'Get a quote', quoteDesc: 'Tell us what you need. We reply within two days.', quoteServices: 'House design, Shop fit-out, Building permit drawings' },
  { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Mon–Fri 8:30–17:30' },
], 'plans');

// Jobs: Dawit Fashion (seed.mjs) is hiring a sales assistant.
await q(`UPDATE showrooms SET sections = (sections::jsonb || $2::jsonb)::text WHERE id = $1`, [d.fashionSite.id, JSON.stringify([{ type: 'job_openings', jobsTitle: "We're hiring", jobs: [
  { title: 'Sales assistant', type: 'Full time', desc: 'Help customers find the right clothes. Friendly and on time.', salary: '9,000 Birr a month' },
] }])]);

const extraCleanup = async () => {};
const SITES = { tour: tourSite, school: schoolSite, car: carSite, bakery: d.bakerySite, arch: archSite, fashion: d.fashionSite };
const siteUrl = (s) => `${WEB}/showroom/${s.slug}`;

try {
  /**
   * One customer flow on a business's website: the section with its button (a), tap it,
   * the form (b), the phone typed in (c1, c2), Send (d), and the app's own answer (e).
   * `choose` makes the kind's choices first; the request must be saved as an order of `biz`.
   */
  async function flow(page, S, { site, button, choose, send, done, biz }) {
    await page.goto(siteUrl(site), { waitUntil: 'networkidle' });
    await settle(page, 1500);
    const n0 = (await q('SELECT count(*)::int AS n FROM orders WHERE business_id = $1', [biz])).rows[0].n;
    let box = page.locator('body');
    if (button) {
      await spotTap(page, S, 'a', 'open', visible(page.getByRole('button', { name: button, exact: true })));
      box = visible(page.getByRole('dialog'));
      await box.waitFor({ timeout: 10000 });
    }
    // The signed-in customer's own e-mail is filled in; a plain one reads better on screen.
    const email = box.getByLabel('Email', { exact: true });
    if (await email.isVisible().catch(() => false)) await email.fill('kebede@example.com');
    await page.waitForTimeout(600);
    if (choose) await choose(page, box, S);
    await page.evaluate(() => document.activeElement?.blur());
    await cap.snap(page, S, 'b', { wait: 300 });
    const phone = box.getByLabel('Phone', { exact: true });
    await phone.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await typeIn(page, S, 'c', phone, ['+251 911 ', '234 567']);
    await spotTap(page, S, 'd', 'send', visible(box.getByRole('button', { name: send })));
    const answer = visible(page.getByText(done, { exact: true }));
    await answer.waitFor({ timeout: 15000 });
    // A form on the page (not in a sheet) answers in place: bring the answer into view.
    if (!button) await answer.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await cap.snap(page, S, 'e', { wait: 400 });
    const n1 = (await q('SELECT count(*)::int AS n FROM orders WHERE business_id = $1', [biz])).rows[0].n;
    if (n1 <= n0) throw new Error(`Expected a new order for this business (${n0} → ${n1})`);
  }

  // ── 1 · Tours: Book seats on the Simien trek ──
  await step('k-tour', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: tourSite, button: 'Book seats', send: 'Send booking request', done: 'Booking request sent', biz: tourBiz,
  }));
  // ── 2 · Classes: Enrol in Spoken English ──
  await step('k-class', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: schoolSite, button: 'Enrol', send: 'Send enrolment', done: 'Enrolment sent', biz: schoolBiz,
  }));
  // ── 3 · Rentals: the Land Cruiser for three days, with a driver ──
  await step('k-rent', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: carSite, button: 'Check dates', send: 'Send booking request', done: 'Rental request sent', biz: carBiz,
    choose: async (page, box, S) => {
      await box.getByLabel('Return', { exact: true }).fill(day(4));
    },
  }));
  // ── 4 · Gift cards: buy a 500 Birr gift card for a friend ──
  await step('k-gift', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: d.bakerySite, button: 'Buy', send: 'Order and pay the business', done: 'Ordered', biz: d.bakery,
    choose: async (page, box, S) => {
      await box.getByLabel('For (optional)').fill('Hanna');
    },
  }));
  // ── 5 · Quotes: ask an architect for a house design ──
  await step('k-quote', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: archSite, send: 'Send request', done: 'Request sent', biz: archBiz,
    choose: async (page, box, S) => {
      const what = page.getByLabel('What do you need?');
      await what.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -90));
      await cap.snap(page, S, 'a', { wait: 300 });
      await cap.mark(page, S, 'open', what, { scroll: false });
      await what.selectOption('House design');
      await page.getByLabel('Tell us a little more').fill('A two-storey family home on a 200 m² plot in CMC.');
      await page.getByLabel('Budget (optional)').selectOption({ index: 4 });
    },
  }));
  // ── 6 · Jobs: apply to Dawit Fashion ──
  await step('k-job', () => cap.page(d.kebede), (page, S) => flow(page, S, {
    site: d.fashionSite, button: 'Apply for Sales assistant', send: 'Send application', done: 'Application sent', biz: d.fashion,
    choose: async (page, box, S) => {
      await box.getByLabel(/A few words about you/).fill('Two years in a clothes shop in Piassa. I can start in January.');
    },
  }));
} finally {
  await extraCleanup().catch(() => {});
  await cap.close();
  await d.cleanup();
}
if (failed.length) { console.log(`\n${failed.length} step(s) failed:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
