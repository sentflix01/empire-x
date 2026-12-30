#!/usr/bin/env node
// Larger previews of chosen photos.  usage: look.mjs <out.jpg> <search-slug>#<index> ...
import fs from 'node:fs';
import { curl, drawSheet, fail, label, mapLimit, readJson, workFolder } from './common.mjs';

const S = workFolder();
const [out, ...refs] = process.argv.slice(2);
if (!out || !refs.length) fail('usage: look.mjs <out.jpg> <search-slug>#<index> ...');
fs.mkdirSync(`${S}/thumbs`, { recursive: true });

const files = await mapLimit(refs, 8, async (ref) => {
  const [slug, i] = ref.split('#');
  const r = readJson(`${S}/cache/${slug}.json`).results[Number(i)];
  const f = `${S}/thumbs/${r.id}_s.jpg`;
  if (!fs.existsSync(f)) await curl('-s', '-o', f, r.urls.small);
  return f;
});

const [W, H, cols] = [410, 420, 3];
const at = (k) => [(k % cols) * W, Math.floor(k / cols) * H];
await drawSheet(out, {
  width: cols * W,
  height: Math.ceil(refs.length / cols) * H,
  background: 'white',
  quality: 75,
  pictures: files.map((image, k) => ({ image, x: at(k)[0], y: at(k)[1] + 14, w: 400, h: 400 })),
  overlay: refs.map((ref, k) => label(at(k)[0] + 2, at(k)[1] + 1, ref, 'black')).join(''),
});
