// Opens every reference website (a standard browser, no disguise: sites that
// refuse automated visitors are recorded as blocked, not worked around) in note/template-reference-sites/sites.csv in a real
// browser, as a visitor would, and records what the visitor sees and can do.
//   node capture.mjs <outDir> [--only=<row numbers or type substring>] [--concurrency=4]
// Per site: home page at 1440 and 390 wide (screenshots), the text of the menu,
// headings, buttons and form fields, features found, and up to 4 inner pages
// chosen by what the business does (shop, book, menu, quote, track, contact...).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const out = process.argv[2];
if (!out) { console.error('usage: capture.mjs <outDir>'); process.exit(1); }
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const conc = Number(arg('concurrency', '4'));
const only = arg('only', '');
mkdirSync(join(out, 'shots'), { recursive: true });

function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const csvPath = new URL('../../template-reference-sites/sites.csv', import.meta.url);
const [hdr, ...data] = parseCsv(readFileSync(csvPath, 'utf8')).filter((r) => r.length > 3);
const H = Object.fromEntries(hdr.map((h, i) => [h, i]));
let typeNo = 0, last = '';
const sites = data.map((r, i) => {
  if (r[H.business_type] !== last) { typeNo++; last = r[H.business_type]; }
  return { id: i + 1, typeNo, category: r[H.category], subcategory: r[H.subcategory], type: r[H.business_type],
    name: r[H.website_name], url: r[H.url], lessSure: r[H.less_sure] === 'yes' };
}).filter((s) => {
  if (!only) return true;
  if (/^[\d,-]+$/.test(only)) {
    const set = new Set(); for (const p of only.split(',')) { const [a, b] = p.split('-').map(Number); for (let n = a; n <= (b || a); n++) set.add(n); }
    return set.has(s.typeNo);
  }
  return s.type.toLowerCase().includes(only.toLowerCase()) || s.category.toLowerCase().includes(only.toLowerCase());
});

// What a visitor can do, found from visible text, links, fields and known widgets.
const FEATURES = {
  cart: /\b(add to (cart|bag|basket|trolley)|basket|shopping bag|my bag|cart)\b/i,
  buy: /\b(buy now|shop now|order now|add to cart|add to bag|checkout)\b/i,
  search: /\b(search)\b/i,
  filters: /\b(filter|sort by|refine)\b/i,
  prices: /(\$|£|€|¥|₹|ETB|Br|birr|USD|EUR|GBP)\s?\d|\d[\d,.]*\s?(€|kr|zł|ETB|birr)/i,
  booking: /\b(book( now| online| an? appointment| a table| a visit| a tour| a class| a lesson| a demo| your| now)?|reserve|reservation|appointment|schedule (a|an|your)|availability|check availability)\b/i,
  dates: /\b(check[- ]?in|check[- ]?out|pick[- ]?up date|return date|departure|select (a )?date|arrival)\b/i,
  orderOnline: /\b(order online|order now|delivery|pick[- ]?up|collection|takeaway|take-away)\b/i,
  menu: /\b(our menu|view menu|menus?\b|food menu|drinks)\b/i,
  quote: /\b(get a quote|request a quote|free quote|quote|estimate|free estimate|request (a )?proposal|rfq|enquir|inquir)\b/i,
  tracking: /\b(track( your)? (order|parcel|package|shipment)|tracking number|track & trace|track and trace)\b/i,
  locations: /\b(store locator|find a (store|location|clinic|branch|dealer|centre|center|doctor|office)|locations?|near me|our (stores|branches|offices))\b/i,
  account: /\b(sign in|log ?in|my account|create account|register)\b/i,
  chat: /\b(live chat|chat with us|chat now)\b/i,
  whatsapp: /whatsapp/i,
  phone: /(\+\d[\d\s().-]{7,}|\(\d{3}\)\s?\d{3}-\d{4}|\b\d{3}[ .-]\d{3}[ .-]\d{4}\b|call us|call now)/i,
  email: /[\w.+-]+@[\w-]+\.[\w.]+|email us/i,
  newsletter: /\b(newsletter|subscribe|sign up for (our )?(emails|updates))\b/i,
  reviews: /\b(reviews?|ratings?|testimonials?|stars?|trustpilot)\b/i,
  giftCards: /\b(gift ?cards?|gift vouchers?|e-?gift)\b/i,
  subscription: /\b(subscription|subscribe & save|membership|join now|become a member|plans?\b|pricing)\b/i,
  loyalty: /\b(rewards|loyalty|points)\b/i,
  careers: /\b(careers|jobs|we're hiring|join our team|vacancies)\b/i,
  faq: /\b(faq|frequently asked|help cent(er|re)|questions)\b/i,
  language: /\b(language|english|français|deutsch|español|العربية|አማርኛ|change country|select (your )?(country|region))\b/i,
  blog: /\b(blog|news|articles|insights|stories|journal)\b/i,
  gallery: /\b(gallery|portfolio|our work|projects|case stud(y|ies))\b/i,
  team: /\b(our team|meet the team|our (doctors|people|experts|stylists|staff|leadership)|find a doctor)\b/i,
  emergency: /\b(emergency|24\/7|24 hours|urgent)\b/i,
  donate: /\b(donate|donation|give blood|give now)\b/i,
  apply: /\b(apply( now| online)?|admissions?|enrol|enroll)\b/i,
  courses: /\b(courses?|programs?|programmes?|classes|curriculum)\b/i,
  rooms: /\b(rooms?|suites?|accommodation|stay)\b/i,
  tours: /\b(tours?|trips?|itinerar|departures?|excursions?)\b/i,
  vehicles: /\b(vehicles?|fleet|cars?)\b/i,
  property: /\b(properties|for sale|to rent|listings?|bedrooms?)\b/i,
  downloads: /\b(download|brochure|catalog(ue)?|datasheet|pdf)\b/i,
  map: /google\.com\/maps|maps\.google|mapbox|leaflet|openstreetmap|directions/i,
  video: /<video|youtube\.com\/embed|player\.vimeo/i,
  socials: /(instagram\.com|facebook\.com|tiktok\.com|x\.com\/|twitter\.com|linkedin\.com|youtube\.com)/i,
  payments: /\b(visa|mastercard|paypal|apple pay|google pay|klarna|afterpay|amex)\b/i,
  sizeGuide: /\b(size guide|size chart|find your size)\b/i,
  wishlist: /\b(wishlist|wish list|favourites|favorites|save for later)\b/i,
  compare: /\b(compare)\b/i,
  calculator: /\b(calculator|calculate|estimate your)\b/i,
  certifications: /\b(certified|accredited|licensed|iso \d|organic certified|fda|ce mark)\b/i,
};

const INNER = [
  ['shop', /\b(shop|store|products?|collections?|new in|catalog|women|men|buy)\b/i],
  ['book', /\b(book|reserve|appointment|schedule|availability)\b/i],
  ['menu', /\b(menu|order online|order now)\b/i],
  ['quote', /\b(quote|estimate|enquir|inquir|request)\b/i],
  ['services', /\b(services?|what we do|solutions|treatments|care|programs?|courses?)\b/i],
  ['track', /\b(track)\b/i],
  ['pricing', /\b(pricing|prices|plans|rates|fees|tuition)\b/i],
  ['rooms', /\b(rooms|suites|stay|accommodation|tours?|trips?)\b/i],
  ['contact', /\b(contact|locations?|find us|visit us)\b/i],
  ['about', /\b(about|our story|who we are)\b/i],
];

async function dismiss(page) {
  const labels = [/^accept( all)?( cookies)?$/i, /^allow( all)?( cookies)?$/i, /^(i )?agree$/i, /^got it$/i, /^ok(ay)?$/i,
    /^continue$/i, /^close$/i, /^no,? thanks$/i, /^stay on/i, /^accept & close$/i, /^accept and continue$/i];
  for (const re of labels) {
    const b = page.getByRole('button', { name: re }).first();
    try { if (await b.isVisible({ timeout: 300 })) { await b.click({ timeout: 1500 }); await page.waitForTimeout(400); } } catch {}
  }
  try { await page.keyboard.press('Escape'); } catch {}
}

async function read(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const txt = (el) => (el.innerText || el.getAttribute('aria-label') || el.value || '').replace(/\s+/g, ' ').trim();
    const uniq = (a, n) => [...new Set(a.filter(Boolean).map((s) => s.slice(0, 80)))].slice(0, n);
    const navEls = [...document.querySelectorAll('header a, nav a, [role=navigation] a')];
    const nav = uniq(navEls.map(txt), 60);
    const headings = uniq([...document.querySelectorAll('h1,h2,h3')].filter(vis).map(txt), 50);
    const buttons = uniq([...document.querySelectorAll('button, a[class*=btn], a[class*=button], a[role=button], input[type=submit]')].filter(vis).map(txt), 60);
    const fields = uniq([...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vis).map((el) => {
      const id = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      return `${el.tagName.toLowerCase()}${el.type ? ':' + el.type : ''} ${(id && txt(id)) || el.placeholder || el.name || el.getAttribute('aria-label') || ''}`.trim();
    }), 40);
    const links = [...document.querySelectorAll('a[href]')].map((a) => ({ t: txt(a).slice(0, 60), h: a.href })).filter((l) => l.t && /^https?:/.test(l.h)).slice(0, 400);
    const forms = document.querySelectorAll('form').length;
    const iframes = uniq([...document.querySelectorAll('iframe[src]')].map((f) => { try { return new URL(f.src).hostname; } catch { return ''; } }), 15);
    const scripts = uniq([...document.querySelectorAll('script[src]')].map((s) => { try { return new URL(s.src).hostname; } catch { return ''; } }), 40);
    const body = (document.body && document.body.innerText || '').replace(/\s+/g, ' ');
    return { title: document.title, lang: document.documentElement.lang, nav, headings, buttons, fields, links, forms, iframes, scripts,
      text: body.slice(0, 6000), textLen: body.length, html: document.documentElement.outerHTML.slice(0, 400000),
      jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent.slice(0, 2000)).slice(0, 5),
      height: document.documentElement.scrollHeight };
  });
}

const BLOCK = /access denied|access to this page has been denied|been blocked|you have been blocked|just a moment|attention required|verify you are (a )?human|are you a robot|captcha|request unsuccessful|pardon our interruption|bot detection|incapsula|perimeterx|forbidden/i;

function features(r) {
  const hay = [r.text, r.nav.join(' | '), r.buttons.join(' | '), r.fields.join(' | '), r.links.map((l) => l.t + ' ' + l.h).join(' | ')].join(' || ');
  const f = {};
  for (const [k, re] of Object.entries(FEATURES)) {
    const src = ['map', 'video', 'socials'].includes(k) ? r.html + hay : hay;
    const m = src.match(re); if (m) f[k] = m[0].slice(0, 40);
  }
  if (r.scripts.some((h) => /intercom|zendesk|zdassets|livechat|drift|tawk|crisp|freshchat|gorgias|salesforce-?liveagent|olark|tidio/i.test(h))) f.chat = f.chat || 'chat widget';
  if (r.scripts.concat(r.iframes).some((h) => /opentable|resy|sevenrooms|calendly|acuityscheduling|zocdoc|mindbodyonline|vagaro|booksy|fresha|fareharbor|rezdy|bokun|peek|cloudbeds|siteminder|synxis|booking\.com|treatwell|squareup|setmore|simplybook/i.test(h))) f.bookingWidget = r.scripts.concat(r.iframes).find((h) => /opentable|resy|sevenrooms|calendly|acuity|zocdoc|mindbody|vagaro|booksy|fresha|fareharbor|rezdy|bokun|peek|cloudbeds|siteminder|synxis|booking\.com|treatwell|square|setmore|simplybook/i.test(h));
  if (r.scripts.some((h) => /shopify|cdn\.shopify|bigcommerce|magento|salesforce|demandware|woocommerce|wix|squarespace|webflow|wordpress|wp-content/i.test(h)) || /wp-content|cdn\.shopify|static\.wixstatic|squarespace-cdn|webflow/i.test(r.html)) {
    f.platform = (r.scripts.find((h) => /shopify|bigcommerce|magento|demandware|wix|squarespace|webflow/i.test(h)) || (r.html.match(/wp-content|cdn\.shopify|wixstatic|squarespace|webflow/i) || [''])[0]);
  }
  return f;
}

async function visit(browser, s) {
  const file = join(out, `${String(s.id).padStart(3, '0')}.json`);
  if (existsSync(file)) return;
  const res = { ...s, at: new Date().toISOString(), status: null, finalUrl: null, blocked: false, error: null, desktop: null, mobile: null, inner: [] };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US', timezoneId: 'Africa/Addis_Ababa' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  try {
    const r = await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 35000 });
    res.status = r && r.status();
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await dismiss(page);
    res.finalUrl = page.url();
    const d = await read(page);
    res.blocked = (res.status >= 400 && d.textLen < 3000) || (d.textLen < 1500 && BLOCK.test(d.title + ' ' + d.text));
    res.desktop = { ...d, html: undefined, features: features(d) };
    await page.screenshot({ path: join(out, 'shots', `${String(s.id).padStart(3, '0')}-home-1440.jpg`), type: 'jpeg', quality: 55 });
    await page.screenshot({ path: join(out, 'shots', `${String(s.id).padStart(3, '0')}-home-1440-full.jpg`), type: 'jpeg', quality: 40, fullPage: true, clip: { x: 0, y: 0, width: 1440, height: Math.min(d.height, 6000) } }).catch(() => {});
    if (!res.blocked) {
      // The site's own domain (two labels, three for co.uk-style endings).
      const site = (h) => { const p = h.replace(/^www\./, '').split('.'); return p.slice(/^(co|com|org|net|ac|gov|edu)$/.test(p.at(-2)) && p.length > 2 ? -3 : -2).join('.'); };
      const brand = (h) => site(h).split('.')[0];
      const home = new URL(res.finalUrl).hostname;
      const seen = new Set([res.finalUrl.split('#')[0]]);
      const picks = [];
      // A region gateway (mothercare.com) links to the brand's country sites: those count too.
      for (const sameSite of [true, false]) {
        for (const [kind, re] of INNER) {
          if (picks.length >= 4 || picks.some((p) => p.kind === kind)) continue;
          const l = d.links.find((x) => { const h = new URL(x.h).hostname; return re.test(x.t) && !seen.has(x.h.split('#')[0]) && (sameSite ? site(h) === site(home) : brand(h) === brand(home)); });
          if (l) { seen.add(l.h.split('#')[0]); picks.push({ kind, ...l }); }
        }
        if (picks.length) break;
      }
      // A gateway with no matching words: follow its first country link (UK, US, international).
      if (!picks.length) {
        const g = d.links.find((x) => /\b(uk|united kingdom|us|usa|united states|international|global|english)\b/i.test(x.t) && brand(new URL(x.h).hostname) === brand(home) && !seen.has(x.h.split('#')[0]));
        if (g) picks.push({ kind: 'region', ...g });
      }
      for (const p of picks) {
        try {
          const r2 = await page.goto(p.h, { waitUntil: 'domcontentloaded', timeout: 25000 });
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(800); await dismiss(page);
          const di = await read(page);
          res.inner.push({ kind: p.kind, link: p.t, url: page.url(), status: r2 && r2.status(), ...di, html: undefined, links: undefined, text: di.text.slice(0, 3000), features: features(di) });
          await page.screenshot({ path: join(out, 'shots', `${String(s.id).padStart(3, '0')}-${p.kind}-1440.jpg`), type: 'jpeg', quality: 50 });
        } catch (e) { res.inner.push({ kind: p.kind, link: p.t, url: p.h, error: String(e.message).slice(0, 200) }); }
      }
      // Phone view of the home page.
      const m = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
      const mp = await m.newPage();
      try {
        await mp.goto(res.finalUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await mp.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
        await mp.waitForTimeout(1000); await dismiss(mp);
        const md = await read(mp);
        res.mobile = { title: md.title, buttons: md.buttons, headings: md.headings.slice(0, 15),
          sideways: await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2),
          stickyActions: await mp.evaluate(() => [...document.querySelectorAll('a,button')].filter((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return (s.position === 'fixed' || s.position === 'sticky' || el.closest('[style*=fixed]')) && r.bottom > window.innerHeight - 120 && r.width > 0; }).map((el) => (el.innerText || el.getAttribute('aria-label') || '').trim()).filter(Boolean).slice(0, 6)) };
        await mp.screenshot({ path: join(out, 'shots', `${String(s.id).padStart(3, '0')}-home-390.jpg`), type: 'jpeg', quality: 55 });
      } catch (e) { res.mobile = { error: String(e.message).slice(0, 200) }; }
      await m.close();
    }
  } catch (e) { res.error = String(e.message).split('\n')[0].slice(0, 300); }
  await ctx.close();
  writeFileSync(file, JSON.stringify(res, null, 1));
  console.log(`${s.id}\t${s.type}\t${s.name}\t${res.error ? 'ERROR ' + res.error.slice(0, 60) : res.blocked ? 'BLOCKED ' + res.status : 'ok ' + res.status + ' inner ' + res.inner.length}`);
}

const browser = await chromium.launch();
let i = 0;
await Promise.all(Array.from({ length: conc }, async () => { while (i < sites.length) { const s = sites[i++]; try { await visit(browser, s); } catch (e) { console.log(`${s.id}\tFAIL ${e.message}`); } } }));
await browser.close();
console.log('CAPTUREDONE', sites.length);
