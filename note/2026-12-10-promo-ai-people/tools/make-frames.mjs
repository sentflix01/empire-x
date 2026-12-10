/**
 * Draws the draft frames (no AI, free): for each shot a 1080×1920 PNG with
 * a phone whose screen is a transparent hole (the real app recording shows
 * through it) and a card saying which AI people shot goes there; plus the
 * end card. Reads ../shots.json; writes ../build/frames/.
 * Usage (from frontend-next/): node ../note/2026-12-10-promo-ai-people/tools/make-frames.mjs
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const root = path.resolve(kit, '../..');
const { chromium } = createRequire(path.join(root, 'frontend-next/package.json'))('playwright');
const cfg = JSON.parse(fs.readFileSync(path.join(kit, 'shots.json'), 'utf8'));
const OUT = path.join(kit, 'build/frames');
fs.mkdirSync(OUT, { recursive: true });
const { width: W, height: H } = cfg.size;
const S = cfg.phoneScreen;
const font = (f) => `url('file://${path.join(kit, 'fonts', f)}')`;
const FONTS = `@font-face{font-family:Inter;src:${font('Inter-600.ttf')};font-weight:600}
@font-face{font-family:Inter;src:${font('Inter-800.ttf')};font-weight:800}
@font-face{font-family:Ethiopic;src:${font('NotoSansEthiopic-700.ttf')};font-weight:700}`;
const PALETTE = [['#7c2d12', '#f59e0b'], ['#9a3412', '#fb923c'], ['#1e3a8a', '#60a5fa'], ['#312e81', '#a78bfa'], ['#064e3b', '#34d399'], ['#7c2d12', '#fbbf24']];

const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [i, shot] of cfg.shots.entries()) {
  const [a, b] = PALETTE[i % PALETTE.length];
  const r = 64; // screen corner radius
  await page.setContent(`<html><head><style>${FONTS} body{margin:0;background:transparent}</style></head><body>
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0">
    <defs>
      <radialGradient id="g" cx="30%" cy="20%" r="90%"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></radialGradient>
      <mask id="m"><rect width="${W}" height="${H}" fill="white"/><rect x="${S.x}" y="${S.y}" width="${S.width}" height="${S.height}" rx="${r}" fill="black"/></mask>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#g)" mask="url(#m)"/>
    <rect x="${S.x - 22}" y="${S.y - 22}" width="${S.width + 44}" height="${S.height + 44}" rx="${r + 20}" fill="none" stroke="#0b0b0f" stroke-width="44"/>
    <rect x="${S.x - 44}" y="${S.y - 44}" width="${S.width + 88}" height="${S.height + 88}" rx="${r + 40}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/>
  </svg>
  <div style="position:absolute;left:60px;right:60px;top:70px;padding:22px 30px;border-radius:28px;background:rgba(0,0,0,.35);border:3px dashed rgba(255,255,255,.7);color:#fff;font-family:Inter;font-weight:600;font-size:30px;line-height:1.3">
    <div style="font-weight:800;font-size:26px;letter-spacing:.12em;text-transform:uppercase;opacity:.85">AI people shot ${i + 1} — goes here</div>
    <div style="margin-top:8px">${shot.people}</div>
  </div>
  </body></html>`);
  await page.screenshot({ path: path.join(OUT, `${shot.id}.png`), omitBackground: true });
}
// End card
await page.setContent(`<html><head><style>${FONTS} body{margin:0}</style></head><body>
  <div style="width:${W}px;height:${H}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:48px;background:radial-gradient(circle at 30% 20%,#3b82f6,#1e3a8a);color:#fff;text-align:center">
    <div style="font-family:Inter;font-weight:800;font-size:96px;letter-spacing:-.02em">Nodbusiness</div>
    <div style="font-family:Ethiopic;font-weight:700;font-size:72px">${cfg.end.am}</div>
    <div style="font-family:Inter;font-weight:600;font-size:56px;opacity:.95">${cfg.end.en}</div>
    <div style="margin-top:40px;font-family:Inter;font-weight:800;font-size:44px;padding:26px 60px;border-radius:999px;background:#fff;color:#1d4ed8">${cfg.end.cta}</div>
  </div></body></html>`);
await page.screenshot({ path: path.join(OUT, 'end.png') });
await browser.close();
console.log(`frames written to ${OUT}`);
