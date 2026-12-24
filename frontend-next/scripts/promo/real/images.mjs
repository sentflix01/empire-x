/**
 * Demo pictures for the real-screen captures (no stock photos, no people):
 * a big emoji on a warm gradient, like the café kit's
 * (note/2026-12-10-promo-ai-people/tools/make-images.mjs). Written to the
 * LOCAL backend's uploads/promo-real/, served at
 * http://localhost:3001/uploads/promo-real/<name>.jpg. Uploads are not in Git.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
export const IMG_DIR = path.join(root, 'backend/uploads/promo-real');
export const IMG = (n) => `http://localhost:3001/uploads/promo-real/${n}.jpg`;
export const IMG_FILE = (n) => path.join(IMG_DIR, `${n}.jpg`);

const IMAGES = [
  // Personal posts
  ['sunset', '🌅', '#7c2d12', '#fb923c'], ['lake', '🏞️', '#14532d', '#86efac'], ['coffee', '☕', '#3f2a1d', '#d97706'],
  ['flowers', '💐', '#831843', '#f9a8d4'], ['family', '🎂', '#4c1d95', '#c4b5fd'], ['city', '🌆', '#1e3a8a', '#93c5fd'],
  ['market', '🧺', '#713f12', '#fde68a'], ['run', '🏃', '#064e3b', '#6ee7b7'],
  // Dawit Fashion
  ['dress', '👗', '#701a75', '#f0abfc'], ['shoes', '👟', '#1e3a8a', '#7dd3fc'], ['bag', '👜', '#7c2d12', '#fdba74'], ['shop', '🛍️', '#581c87', '#d8b4fe'],
  // Sara Bakery and others
  ['bread', '🍞', '#78350f', '#fcd34d'], ['cake', '🍰', '#9d174d', '#fbcfe8'], ['pharmacy', '💊', '#065f46', '#a7f3d0'], ['garage', '🔧', '#334155', '#cbd5e1'],
  // Hotels
  ['hotel1', '🏨', '#1e40af', '#93c5fd'], ['hotel2', '🏩', '#0f766e', '#99f6e4'], ['hotel3', '🌿', '#166534', '#bbf7d0'],
  ['room1', '🛏️', '#1e3a8a', '#bfdbfe'], ['room2', '🛌', '#4338ca', '#c7d2fe'], ['pool', '🏊', '#0369a1', '#7dd3fc'], ['breakfast', '🥐', '#92400e', '#fde68a'],
  // Abebe Store, built in the video
  ['store', '🏪', '#1d4ed8', '#93c5fd'], ['teff', '🌾', '#713f12', '#fef08a'], ['honey', '🍯', '#92400e', '#fcd34d'], ['basket', '🧺', '#14532d', '#bbf7d0'], ['spices', '🌶️', '#991b1b', '#fca5a5'],
  // Builder video: Sunrise Hotel, built in the video
  ['sunrise', '🌄', '#9a3412', '#fdba74'], ['suite', '🛎️', '#7c2d12', '#fed7aa'],
  // Audience videos (14 Dec): more people's posts
  ['wedding', '💍', '#831843', '#fbcfe8'], ['football', '⚽', '#14532d', '#86efac'], ['garden', '🌻', '#713f12', '#fde047'],
  ['books', '📚', '#1e3a8a', '#bfdbfe'], ['music', '🎶', '#4c1d95', '#ddd6fe'], ['art', '🎨', '#9a3412', '#fed7aa'],
  ['puppy', '🐶', '#78350f', '#fde68a'], ['mountain', '⛰️', '#334155', '#cbd5e1'],
  // Supermarkets
  ['market2', '🛒', '#065f46', '#a7f3d0'], ['minimarket', '🏬', '#9a3412', '#fdba74'], ['milk', '🥛', '#1e40af', '#e0f2fe'],
  ['rice', '🍚', '#57534e', '#f5f5f4'], ['eggs', '🥚', '#92400e', '#fef3c7'], ['oil', '🫒', '#365314', '#d9f99d'],
  ['sugar', '🧂', '#475569', '#f1f5f9'], ['banana', '🍌', '#a16207', '#fef08a'], ['tomato', '🍅', '#991b1b', '#fecaca'],
  ['onion', '🧅', '#7c2d12', '#fed7aa'], ['pasta', '🍝', '#b45309', '#fde68a'], ['soap', '🧼', '#0e7490', '#cffafe'],
  ['coffeebeans', '🫘', '#422006', '#d6a77a'], ['apple', '🍎', '#991b1b', '#fecaca'],
  // Restaurants
  ['restaurant', '🍽️', '#7f1d1d', '#fca5a5'], ['kitchen2', '🥘', '#9a3412', '#fdba74'], ['tibs', '🥩', '#7f1d1d', '#fecaca'],
  ['shiro', '🍲', '#92400e', '#fde68a'], ['firfir', '🫓', '#a16207', '#fef3c7'], ['juice', '🧃', '#15803d', '#bbf7d0'],
  ['burger', '🍔', '#92400e', '#fed7aa'], ['pizza', '🍕', '#b91c1c', '#fde68a'],
  // Salon, pharmacy, garage
  ['salon', '💇', '#9d174d', '#fbcfe8'], ['nails', '💅', '#be185d', '#fce7f3'], ['braids', '👩🏾‍🦱', '#6b21a8', '#e9d5ff'],
  ['medicine', '🩺', '#065f46', '#a7f3d0'], ['carfix', '🚗', '#1e293b', '#cbd5e1'],
  // The new user's own business (video 1) and Abebe's café (video 2)
  ['toys', '🧸', '#9a3412', '#fed7aa'], ['cafe', '☕', '#422006', '#fcd34d'], ['macchiato', '🥤', '#78350f', '#fde68a'],
  // Feature clip "More kinds of business" (24 Dec): a trek, a school, cars for hire, an architect
  ['trek', '🥾', '#14532d', '#bbf7d0'], ['simien', '🏔️', '#334155', '#e2e8f0'], ['classroom', '📖', '#1e3a8a', '#bfdbfe'],
  ['car1', '🚙', '#0f172a', '#93c5fd'], ['car2', '🚐', '#1e293b', '#e2e8f0'], ['plans', '📐', '#78350f', '#fde68a'],
  // Feature clip "Track an order" (24 Dec)
  ['parcel', '📦', '#7c2d12', '#fed7aa'],
];

export async function makeImages(chromium) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const missing = IMAGES.filter(([n]) => !fs.existsSync(IMG_FILE(n)));
  if (!missing.length) return;
  const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  for (const [name, emoji, a, b] of missing) {
    await page.setContent(`<html><body style="margin:0;display:flex;align-items:center;justify-content:center;height:600px;background:radial-gradient(circle at 30% 25%, ${b}, ${a});">
      <div style="font-size:250px;filter:drop-shadow(0 20px 30px rgba(0,0,0,.35))">${emoji}</div></body></html>`);
    await page.screenshot({ path: IMG_FILE(name), type: 'jpeg', quality: 85 });
  }
  await browser.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium } = createRequire(path.join(here, '../../../package.json'))('playwright');
  await makeImages(chromium);
  console.log(`Pictures in ${IMG_DIR}`);
}
