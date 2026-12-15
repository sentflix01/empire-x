/**
 * Demo data for the promo screen recordings (LOCAL stack only): a café
 * owner "Selam" with a paid business, a published café website (menu,
 * offer, about, gallery, contact) whose menu items are real products, and
 * a customer "Abel" who follows her. Returns ids; cleanup() deletes it all.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const be = createRequire(path.join(root, 'backend/package.json'));
const { Pool } = be('pg');
const bcrypt = be('bcryptjs');
const TERMS_VERSION = /TERMS_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'backend/lib/legalVersions.ts'), 'utf8'))[1];
const IMG = (n) => `http://localhost:3001/uploads/promo-kit/${n}.jpg`;

export async function seed() {
  if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '')) throw new Error('Local DATABASE_URL required');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const tag = crypto.randomBytes(3).toString('hex');
  const pw = `Promo-${crypto.randomBytes(8).toString('hex')}`;
  const mk = async (name, display) => {
    const { rows: [u] } = await pool.query(
      `INSERT INTO users (email,password_hash,full_name,provider,is_verified,is_demo,is_seed,birth_year,age_confirmed_at,terms_version_accepted,terms_accepted_at)
       VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE,1992,NOW(),$4,NOW()) RETURNING id, email`,
      [`${name}.${tag}@example.com`, await bcrypt.hash(pw, 10), display, TERMS_VERSION]);
    await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)`, [u.id, display]);
    return u;
  };
  const owner = await mk('selam.t', 'Selam Tesfaye');
  const buyer = await mk('abel.g', 'Abel Girma');
  await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2),($2,$1) ON CONFLICT DO NOTHING', [buyer.id, owner.id]);
  const { rows: [biz] } = await pool.query(
    `INSERT INTO businesses (owner_id,business_name,business_category,business_description,visibility,business_theme_color)
     VALUES ($1,'Selam Café','food','Coffee, breakfast and fresh juice in Bole.','public','#b45309') RETURNING id`, [owner.id]);
  await pool.query(`INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [biz.id]);
  // A clearly fictional telebirr account, so customers can order and pay the café directly.
  await pool.query(`INSERT INTO business_payment_accounts (business_id,method,provider_name,account_name,account_number,instructions,is_active,sort_order)
     VALUES ($1,'mobile_money','telebirr','Selam Café (demo)','0900 000 000','Demo account for the promo video.',TRUE,0)`, [biz.id]);
  const product = async (title, price, img) => (await pool.query(
    `INSERT INTO products (seller_id,business_id,title,price,currency,stock,status,category,images)
     VALUES ($1,$2,$3,$4,'ETB',50,'active','food',$5) RETURNING id`, [owner.id, biz.id, title, price, JSON.stringify([IMG(img)])])).rows[0].id;
  const macchiato = await product('Macchiato', 45, 'macchiato');
  const buna = await product('Coffee ceremony (buna)', 120, 'buna');
  const bombolino = await product('Bombolino', 35, 'bombolino');
  const ful = await product('Ful breakfast', 150, 'ful');
  const juice = await product('Mango juice', 90, 'juice');
  const ends = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const sections = [
    { type: 'hero', title: 'Selam Café', subtitle: 'Coffee, breakfast and fresh juice in Bole', cta: 'See our menu', heroBg: '#b45309', heroBg2: '#7c2d12' },
    { type: 'menu', menuTitle: 'Our menu', dishes: [
      { category: 'Coffee', name: 'Macchiato', desc: 'Our signature', price: '45 ETB', photo: IMG('macchiato'), product_id: macchiato },
      { category: 'Coffee', name: 'Coffee ceremony (buna)', desc: 'For 2–3 people', price: '120 ETB', photo: IMG('buna'), product_id: buna },
      { category: 'Breakfast', name: 'Ful breakfast', desc: 'With fresh bread', price: '150 ETB', photo: IMG('ful'), product_id: ful },
      { category: 'Sweets', name: 'Bombolino', desc: 'Warm, every morning', price: '35 ETB', photo: IMG('bombolino'), product_id: bombolino },
      { category: 'Juice', name: 'Mango juice', desc: 'Fresh, no sugar added', price: '90 ETB', photo: IMG('juice'), product_id: juice },
    ] },
    { type: 'offer', offerTitle: '2 macchiatos for 80 ETB', offerDesc: 'Every morning this week, 7–10 am', offerPhoto: IMG('offer'), offerEnds: ends, offerBtn: 'Order now' },
    { type: 'about', aboutTitle: 'About us', aboutDesc: 'A family café in Bole since 2018. We roast our own coffee every morning.', aboutImage: IMG('interior') },
    { type: 'contact', location: 'Bole, near Edna Mall', hours: 'Every day 7:00–21:00' },
  ];
  const { rows: [site] } = await pool.query(
    `INSERT INTO showrooms (owner_id,business_id,title,description,category,sections,status,slug,theme_color,spotlight_mode,spotlight_section_ids,cover_image)
     VALUES ($1,$2,'Selam Café','Coffee, breakfast and fresh juice in Bole','Food & Beverage',$3,'published',$4,'#b45309','carousel','["menu","offer","about"]',$5) RETURNING id, slug`,
    [owner.id, biz.id, JSON.stringify(sections), `selam-cafe-${tag}`, IMG('interior')]);
  return {
    pool, tag, pw, owner, buyer, bizId: biz.id, site, products: { macchiato, buna, bombolino, ful, juice },
    async cleanup() { await pool.query('DELETE FROM users WHERE id = ANY($1)', [[owner.id, buyer.id]]); await pool.end(); },
  };
}

/** Sign in through the real login page. */
export async function signIn(page, web, email, pw) {
  await page.goto(`${web}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel(/email/i).first().fill(email);
  await page.getByLabel(/^password/i).first().fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((x) => !x.pathname.startsWith('/login'), { timeout: 20000 });
}
