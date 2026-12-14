/**
 * Café illustrations for the demo data (no stock photos, no real people):
 * warm gradients with a big emoji and a word. Written to the local backend's
 * uploads/promo-kit/ so the local app serves them at
 * http://localhost:3001/uploads/promo-kit/<name>.jpg
 * Usage (from frontend-next/): node ../note/2026-12-10-promo-ai-people/tools/make-images.mjs
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const { chromium } = createRequire(path.join(root, 'frontend-next/package.json'))('playwright');
const OUT = path.join(root, 'backend/uploads/promo-kit');
fs.mkdirSync(OUT, { recursive: true });
const IMAGES = [
  ['macchiato', '☕', '#7c2d12', '#f59e0b'],
  ['buna', '🫖', '#3f2a1d', '#b45309'],
  ['bombolino', '🍩', '#9a3412', '#fdba74'],
  ['ful', '🥣', '#365314', '#a3e635'],
  ['juice', '🥭', '#c2410c', '#fde047'],
  ['interior', '🪴', '#134e4a', '#5eead4'],
  ['offer', '🎉', '#1d4ed8', '#a78bfa'],
];
const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
for (const [name, emoji, a, b] of IMAGES) {
  await page.setContent(`<html><body style="margin:0;display:flex;align-items:center;justify-content:center;height:600px;background:radial-gradient(circle at 30% 25%, ${b}, ${a});">
    <div style="font-size:260px;filter:drop-shadow(0 20px 30px rgba(0,0,0,.35))">${emoji}</div></body></html>`);
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 85 });
}
await browser.close();
console.log(`wrote ${IMAGES.length} images to ${OUT}`);
