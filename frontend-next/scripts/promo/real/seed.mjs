/**
 * Demo data for the guide and builder videos' real screens (LOCAL stack
 * only; refuses any other database). Everyone is fictional, with
 * @example.com addresses, and is deleted again by cleanup().
 *
 *   Hanna        the viewer: personal posts, friends with Dawit and Meron
 *   Dawit        a friend with a business, "Dawit Fashion" (dresses, shoes, bags)
 *   Meron        a friend who posts and comments
 *   Sara Bakery  a shop near you
 *   3 hotels     Sunrise Hotel 0.8 km, Blue Nile Inn 1.6 km, Garden Lodge 3.2 km,
 *                with rooms, prices, ratings and a booking-ready website
 *   Abebe        a store owner (orders arrive for him in the "buyers" step)
 *   Kebede       a customer
 * The capture's phone stands in Bole, Addis Ababa (lib.mjs PHONE.geolocation).
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { IMG } from './images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const be = createRequire(path.join(root, 'backend/package.json'));
const { Pool } = be('pg');
const bcrypt = be('bcryptjs');
const TERMS_VERSION = /TERMS_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'backend/lib/legalVersions.ts'), 'utf8'))[1];
export const HERE = { lat: 8.9956, lng: 38.7869 };

export async function seed() {
  if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '')) throw new Error('Local DATABASE_URL required');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const q = (sql, args) => pool.query(sql, args);
  const tag = crypto.randomBytes(3).toString('hex');
  // A run that was stopped half-way may have left its demo people behind: remove them first.
  await q(`DELETE FROM users WHERE email ~ '^(hanna|dawit|meron|sara|abebe|kebede|sunrise|bluenile|garden|tana)\\.[0-9a-f]{6}@example\\.com$'`);
  const pw = `Promo-${crypto.randomBytes(8).toString('hex')}`;
  const hash = await bcrypt.hash(pw, 10);
  const users = [];
  const mk = async (key, display) => {
    const { rows: [u] } = await q(
      `INSERT INTO users (email,password_hash,full_name,provider,is_verified,is_demo,is_seed,birth_year,age_confirmed_at,terms_version_accepted,terms_accepted_at)
       VALUES ($1,$2,$3,'local',TRUE,FALSE,FALSE,1993,NOW(),$4,NOW()) RETURNING id, email`,
      [`${key}.${tag}@example.com`, hash, display, TERMS_VERSION]);
    await q('INSERT INTO user_profiles (user_id, display_name) VALUES ($1,$2)', [u.id, display]);
    users.push(u.id);
    return { ...u, pw, name: display };
  };
  const friends = async (a, b) => q('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2),($2,$1) ON CONFLICT DO NOTHING', [a.id, b.id]);
  const post = async (u, content, img, minutesAgo) => (await q(
    `INSERT INTO posts (author_id,author_name,content,image_url,post_type,created_at,updated_at)
     VALUES ($1,$2,$3,$4,$5,NOW()-make_interval(mins => $6),NOW()-make_interval(mins => $6)) RETURNING id`,
    [u.id, u.name, content, img ? IMG(img) : null, img ? 'image' : 'text', minutesAgo])).rows[0].id;
  const like = async (u, postId, reaction = '❤️') => {
    await q('INSERT INTO likes (target_id,target_type,user_id,reaction) VALUES ($1,\'post\',$2,$3)', [postId, u.id, reaction]);
    await q('UPDATE posts SET like_count = like_count + 1 WHERE id = $1', [postId]);
  };
  const comment = async (u, postId, content) => {
    await q('INSERT INTO comments (post_id,author_id,author_name,content) VALUES ($1,$2,$3,$4)', [postId, u.id, u.name, content]);
    await q('UPDATE posts SET comment_count = comment_count + 1 WHERE id = $1', [postId]);
  };
  /** A direct chat from `a` to `b` with one message; returns the conversation id. */
  const dm = async (a, b, text, businessId = null) => {
    const { rows: [c] } = await q(`INSERT INTO conversations (type,business_id,last_message,last_message_at,participant_ids,participant_names)
      VALUES ('dm',$1,$2,NOW(),$3,$4) RETURNING id`, [businessId, text, JSON.stringify([a.id, b.id]), JSON.stringify([a.name, b.name])]);
    await q('INSERT INTO conversation_participants (conversation_id,user_id,role,accepted_at) VALUES ($1,$2,\'member\',NOW()),($1,$3,\'member\',NOW())', [c.id, a.id, b.id]);
    await q('INSERT INTO messages (conversation_id,sender_id,sender_name,content) VALUES ($1,$2,$3,$4)', [c.id, a.id, a.name, text]);
    return c.id;
  };
  const business = async (owner, name, category, description, color, km, bearing, rating = 0, reviews = 0) => {
    const lat = HERE.lat + (km / 111) * Math.cos(bearing), lng = HERE.lng + (km / 111) * Math.sin(bearing);
    const { rows: [b] } = await q(
      `INSERT INTO businesses (owner_id,business_name,business_category,business_description,visibility,business_theme_color,latitude,longitude,business_address,average_rating,review_count)
       VALUES ($1,$2,$3,$4,'public',$5,$6,$7,'Bole, Addis Ababa',$8,$9) RETURNING id`, [owner.id, name, category, description, color, lat, lng, rating, reviews]);
    await q(`INSERT INTO business_subscriptions (business_id,tier,status,current_period_start,current_period_end) VALUES ($1,'pro','active',NOW(),NOW()+INTERVAL '30 days')`, [b.id]);
    await q(`INSERT INTO business_payment_accounts (business_id,method,provider_name,account_name,account_number,instructions,is_active,sort_order)
       VALUES ($1,'mobile_money','telebirr',$2,'0900 000 000','Demo account for the promo video.',TRUE,0)`, [b.id, `${name} (demo)`]);
    return b.id;
  };
  const product = async (owner, bizId, title, price, img, category) => (await q(
    `INSERT INTO products (seller_id,business_id,title,price,currency,stock,status,category,images)
     VALUES ($1,$2,$3,$4,'ETB',20,'active',$5,$6) RETURNING id`, [owner.id, bizId, title, price, category, JSON.stringify([IMG(img)])])).rows[0].id;
  const site = async (owner, bizId, title, description, category, color, sections, cover) => (await q(
    `INSERT INTO showrooms (owner_id,business_id,title,description,category,sections,status,slug,theme_color,cover_image)
     VALUES ($1,$2,$3,$4,$5,$6,'published',$7,$8,$9) RETURNING id, slug`,
    [owner.id, bizId, title, description, category, JSON.stringify(sections), `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${tag}`, color, IMG(cover)])).rows[0];

  try {
  // People and friendships.
  const hanna = await mk('hanna', 'Hanna Bekele');
  const dawit = await mk('dawit', 'Dawit Haile');
  const meron = await mk('meron', 'Meron Alemu');
  const sara = await mk('sara', 'Sara Tadesse');
  const abebe = await mk('abebe', 'Abebe Kebede');
  const kebede = await mk('kebede', 'Kebede Mulu');
  const tana = await mk('tana', 'Tana Guest House');
  const hoteliers = [await mk('sunrise', 'Sunrise Hotel'), await mk('bluenile', 'Blue Nile Inn'), await mk('garden', 'Garden Lodge')];
  await friends(hanna, dawit); await friends(hanna, meron); await friends(dawit, meron);

  // Personal feed: friends' posts with photos, likes and comments.
  const p1 = await post(dawit, 'Sunday at Entoto. What a view!', 'lake', 50);
  const p2 = await post(meron, 'Coffee with my sisters ☕', 'coffee', 95);
  const p3 = await post(dawit, 'New dresses just arrived at the shop 👗', 'dress', 140);
  const p4 = await post(meron, 'Happy birthday, Mum! 🎂', 'family', 200);
  const p5 = await post(dawit, 'Evening in Bole', 'city', 260);
  for (const [u, p, r] of [[meron, p1, '❤️'], [hanna, p1, '👏'], [dawit, p2, '❤️'], [hanna, p2, '😂'], [meron, p3, '😮'], [hanna, p4, '❤️'], [dawit, p4, '❤️']]) await like(u, p, r);
  await comment(meron, p1, 'Beautiful! 😍');
  await comment(hanna, p2, 'Miss you all!');
  await comment(dawit, p4, 'Happy birthday!');

  // Dawit Fashion (a friend's business) and Sara Bakery (near you).
  const fashion = await business(dawit, 'Dawit Fashion', 'retail', 'Clothes for every day, in Bole.', '#a21caf', 1.1, 0.6, 4.7, 41);
  const dress = await product(dawit, fashion, 'Summer dress', 650, 'dress', 'fashion');
  const shoes = await product(dawit, fashion, 'Running shoes', 900, 'shoes', 'fashion');
  const bag = await product(dawit, fashion, 'Leather bag', 400, 'bag', 'fashion');
  const fashionSite = await site(dawit, fashion, 'Dawit Fashion', 'Clothes for every day, in Bole.', 'Retail', '#a21caf', [
    { type: 'hero', title: 'Dawit Fashion', subtitle: 'Clothes for every day', cta: 'Shop now', heroBg: '#a21caf', heroBg2: '#581c87' },
    { type: 'items', itemsTitle: 'New in', items: [
      { name: 'Summer dress', desc: 'Light cotton', price: '650 ETB', product_id: dress },
      { name: 'Running shoes', desc: 'All sizes', price: '900 ETB', product_id: shoes },
      { name: 'Leather bag', desc: 'Handmade', price: '400 ETB', product_id: bag },
    ] },
    { type: 'gallery', galleryTitle: 'Our shop', galleryImages: [{ url: IMG('shop') }, { url: IMG('dress') }, { url: IMG('shoes') }, { url: IMG('bag') }] },
    { type: 'contact', location: 'Bole, near Edna Mall', hours: 'Mon–Sat 9:00–20:00' },
  ], 'shop');
  const bakery = await business(sara, 'Sara Bakery', 'food', 'Fresh bread every morning.', '#b45309', 0.5, 2.2, 4.9, 87);
  await product(sara, bakery, 'Fresh bread', 25, 'bread', 'food');
  await product(sara, bakery, 'Birthday cake', 750, 'cake', 'food');
  const bakerySite = await site(sara, bakery, 'Sara Bakery', 'Fresh bread every morning.', 'Food & Beverage', '#b45309', [
    { type: 'hero', title: 'Sara Bakery', subtitle: 'Fresh bread every morning', cta: 'See today\'s bread', heroBg: '#b45309', heroBg2: '#78350f' },
    { type: 'gallery', galleryTitle: 'Today', galleryImages: [{ url: IMG('bread') }, { url: IMG('cake') }] },
    { type: 'contact', location: 'Bole Medhanialem', hours: 'Every day 6:00–20:00' },
  ], 'bread');
  await post(dawit, 'Dawit Fashion: new summer dresses from 650 ETB. Come and see!', 'shop', 30);

  // Three hotels near you, nearest first, with rooms and prices.
  const HOTELS = [
    ['Sunrise Hotel', 0.8, 0.3, 4.8, 128, 'hotel1', '#1d4ed8', [['Standard room', 1800, 'room1'], ['Deluxe room', 2600, 'room2']]],
    ['Blue Nile Inn', 1.6, 2.6, 4.5, 96, 'hotel2', '#0f766e', [['Standard room', 2200, 'room1'], ['Deluxe room', 3000, 'room2']]],
    ['Garden Lodge', 3.2, 4.4, 4.2, 54, 'hotel3', '#15803d', [['Garden room', 1500, 'room1'], ['Family room', 2400, 'room2']]],
  ];
  const hotels = [];
  for (const [i, [name, km, bearing, rating, reviews, cover, color, rooms]] of HOTELS.entries()) {
    const owner = hoteliers[i];
    const id = await business(owner, name, 'hospitality', 'A hotel in Bole: clean rooms, breakfast and free Wi-Fi.', color, km, bearing, rating, reviews);
    for (const [j, [room, price, img]] of rooms.entries()) {
      await q(`INSERT INTO room_types (business_id,name,description,photo_url,price_per_night,currency,max_guests,units,active,sort_order)
               VALUES ($1,$2,$3,$4,$5,'ETB',2,4,TRUE,$6)`, [id, room, 'Breakfast and Wi-Fi included.', IMG(img), price, j]);
    }
    const s = await site(owner, id, name, 'Clean rooms, breakfast and free Wi-Fi in Bole.', 'Hospitality & Tourism', color, [
      { type: 'hero', title: name, subtitle: 'Clean rooms, breakfast and free Wi-Fi', cta: 'Book a room', heroBg: color, heroBg2: '#0f172a' },
      { type: 'rooms', roomsTitle: 'Our rooms', roomsDesc: 'Breakfast included. Check-in from 2 pm.' },
      { type: 'gallery', galleryTitle: 'Photos', galleryImages: [{ url: IMG(cover) }, { url: IMG('pool') }, { url: IMG('breakfast') }, { url: IMG('room2') }] },
      { type: 'contact', location: 'Bole, Addis Ababa', hours: 'Reception open 24 hours' },
    ], cover);
    hotels.push({ id, name, owner, site: s });
  }

  // Tana Guest House builds its website in the builder video: rooms, no site yet.
  const tanaBiz = await business(tana, 'Tana Guest House', 'hospitality', 'A quiet guest house in Bole.', '#0369a1', 2.0, 1.2, 0, 0);
  await q(`INSERT INTO room_types (business_id,name,description,photo_url,price_per_night,currency,max_guests,units,active,sort_order)
           VALUES ($1,'Standard room','Breakfast and Wi-Fi included.',$2,1600,'ETB',2,6,TRUE,0)`, [tanaBiz, IMG('room1')]);

  // Abebe's store: Kebede orders from it (the "buyers" step).
  const store = await business(abebe, 'Abebe Store', 'retail', 'Fresh goods every day.', '#1d4ed8', 0.9, 5.4, 0, 0);
  const teff = await product(abebe, store, 'Teff flour (5 kg)', 450, 'teff', 'food');
  await product(abebe, store, 'Honey', 300, 'honey', 'food');
  await product(abebe, store, 'Berbere spice', 120, 'spices', 'food');

  return {
    pool, tag, pw, tana, tanaBiz, hanna, dawit, meron, sara, abebe, kebede, hotels, fashion, fashionSite, bakery, bakerySite, store, teff,
    posts: { p1, p2, p3, p4, p5 },
    like, comment, post, dm,
    async cleanup() {
      await q('DELETE FROM users WHERE id = ANY($1)', [users]);
      await pool.end();
    },
  };
  } catch (e) {
    // Leave nothing half-made behind.
    await q('DELETE FROM users WHERE id = ANY($1)', [users]).catch(() => {});
    await pool.end();
    throw e;
  }
}
