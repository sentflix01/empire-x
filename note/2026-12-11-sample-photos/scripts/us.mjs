#!/usr/bin/env node
// Cached Unsplash search and contact sheet.  usage: us.mjs "<query>" [orientation] [page]
// Prints the remaining rate limit; writes cache/<slug>.json and sheets/<slug>.jpg in $S.
import fs from 'node:fs';
import { curl, drawSheet, fail, label, loadSharp, mapLimit, read, readJson, remaining, slug, workFolder } from './common.mjs';

const S = workFolder();
const [query, orientation, pageArg] = process.argv.slice(2);
if (!query) fail('usage: us.mjs "<query>" [orientation] [page]');
const page = Number(pageArg ?? 1);
if (!Number.isInteger(page) || page < 1) fail(`not a page number: ${pageArg}`);
const sharp = loadSharp();
for (const d of ['cache', 'thumbs', 'sheets']) fs.mkdirSync(`${S}/${d}`, { recursive: true });

const key = slug(query) + (orientation ? `--${orientation}` : '') + (page > 1 ? `--p${page}` : '');
const file = `${S}/cache/${key}.json`;
if (!fs.existsSync(file)) {
  const params = new URLSearchParams({ query, per_page: '30', content_filter: 'high', page: String(page) });
  if (orientation) params.set('orientation', orientation);
  const [headers, body] = [`${S}/cache/_h.txt`, `${S}/cache/_b.json`];
  const code = String(await curl('-s', '-D', headers, '-o', body, '-w', '%{http_code}', '-H', 'Accept-Version: v1', `https://api.unsplash.com/search/photos?${params}`));
  const left = remaining(read(headers)) ?? '?';
  console.error('API', code, 'remaining', left);
  if (code !== '200') fail(`error ${read(body).slice(0, 200)}`);
  fs.copyFileSync(body, file);
  fs.writeFileSync(`${S}/cache/_remaining`, left);
}

const results = readJson(file).results;
const files = await mapLimit(results, 10, async (r) => {
  const f = `${S}/thumbs/${r.id}.jpg`;
  if (!fs.existsSync(f)) await curl('-s', '-o', f, r.urls.thumb).catch(() => {});
  // A thumbnail that did not arrive leaves an empty place on the sheet.
  return sharp(f).metadata().then(() => f, () => null);
});

const [W, H, cols] = [220, 165, 6];
const pictures = [];
let overlay = '';
results.forEach((r, i) => {
  if (!files[i]) return;
  const [x, y] = [(i % cols) * W, Math.floor(i / cols) * (H + 14)];
  pictures.push({ image: files[i], x: x + 2, y: y + 2, w: W - 4, h: H - 4 });
  overlay += `<rect x="${x + 2}" y="${y + 2}" width="25" height="17" fill="black"/>${label(x + 5, y + 4, String(i), 'yellow')}`;
  overlay += label(x + 2, y + H, (r.alt_description ?? '').slice(0, 36), 'black');
});
const rows = Math.ceil(results.length / cols) || 1;
await drawSheet(`${S}/sheets/${key}.jpg`, { width: cols * W, height: rows * (H + 14), background: 'white', quality: 70, pictures, overlay });
