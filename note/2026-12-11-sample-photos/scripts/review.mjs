#!/usr/bin/env node
// Search, look at and compare sample photos. Set S to a working folder outside Git first.
//
//   review.mjs search <sheet> "query 1" "query 2" ...   one Unsplash request per new query; contact sheet of unused photos
//   review.mjs zoom <sheet> slug:idx ...                large views, with photographer, portfolio and bio
//   review.mjs crop <sheet> slug:idx:x0,y0,x1,y1 ...    enlarged parts (fractions 0-1) to check text, plates and faces
//   review.mjs types <sheet> "Type" ...                 the photos each template uses now (top, About, gallery)
//
// Photos already in the library, and ids mentioned in README.md or picks_added.mjs, are hidden or marked USED.
// Sheets go to $S/rev/<sheet>.jpg, search results to $S/cache/.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, LIB, curl, drawSheet, fail, label, loadSharp, mapLimit, parseLibrary, parsePhotos, read, readJson, remaining, slug, workFolder } from './common.mjs';

const S = workFolder();
const UA = 'SamplePhotoCuration/1.0';
const MARK = `${S}/cache/_remaining`;
for (const d of ['cache', 'thumbs', 'rev']) fs.mkdirSync(`${S}/${d}`, { recursive: true });
const lib = read(LIB);
const known = lib + read(path.join(HERE, '..', 'README.md')) + read(path.join(HERE, 'picks_added.mjs'));
const results = (s) => readJson(`${S}/cache/${s}.json`).results;

/** Downloads a picture once and returns its file. */
async function picture(url, name) {
  const f = `${S}/thumbs/${name}.jpg`;
  if (!(fs.statSync(f, { throwIfNoEntry: false })?.size >= 500)) await curl('-sS', '-L', '-A', UA, '-o', f, url);
  return f;
}

/** cells: [label, picture file or Buffer, or null for an empty place]. */
async function sheet(name, cells, w, h, cols) {
  const at = (i) => [(i % cols) * (w + 6), Math.floor(i / cols) * (h + 20)];
  await drawSheet(`${S}/rev/${name}.jpg`, {
    width: cols * (w + 6),
    height: Math.max(1, Math.ceil(cells.length / cols)) * (h + 20),
    background: 'black',
    quality: 85,
    pictures: cells.flatMap(([, image], i) => (image ? [{ image, x: at(i)[0], y: at(i)[1] + 16, w, h }] : [])),
    overlay: cells.map(([text], i) => label(at(i)[0] + 2, at(i)[1] + 2, text, 'yellow')).join(''),
  });
}

async function search(name, queries, per = 9) {
  const cells = [];
  for (const q of queries) {
    const s = slug(q);
    const f = `${S}/cache/${s}.json`;
    if (!fs.existsSync(f)) {
      const params = new URLSearchParams({ query: q, per_page: '30', content_filter: 'high', orientation: 'landscape' });
      const response = await curl('-sS', '-i', '-A', UA, '-H', 'Accept-Version: v1', `https://api.unsplash.com/search/photos?${params}`);
      const split = response.lastIndexOf('\r\n\r\n') + 4;
      const body = response.subarray(split);
      const left = remaining(response.subarray(0, split).toString());
      if (left) fs.writeFileSync(MARK, left);
      let ok = false;
      try { ok = 'results' in JSON.parse(body); } catch { /* reported below */ }
      if (!ok) fail(`${q}: search failed: ${body.toString().slice(0, 200)}`);
      fs.writeFileSync(f, body);
    }
    const free = results(s).map((r, i) => [`${s}:${i}`, r]).filter(([, r]) => !known.includes(r.id)).slice(0, per);
    cells.push(...free, ...Array.from({ length: per - free.length }, () => ['', null]));
  }
  const files = await mapLimit(cells, 8, ([, r]) => r && picture(r.urls.small, `${r.id}_s`));
  await sheet(name, cells.map(([text], i) => [text, files[i]]), 210, 145, per);
  console.log('requests left this hour:', fs.existsSync(MARK) ? read(MARK) : '?');
}

async function big(ref) {
  const [s, i] = ref.split(':');
  const r = results(s)[Number(i)] ?? fail(`no search result for ${ref}`);
  return [r, await picture(`${r.urls.raw}&w=2400&q=85&fm=jpg`, `${r.id}_b`)];
}

async function zoom(name, refs) {
  const got = await mapLimit(refs, 6, big);
  got.forEach(([r], i) => {
    const u = r.user;
    console.log(refs[i], r.id, known.includes(r.id) ? 'USED' : 'free', '|', u.name, '|', u.portfolio_url ?? 'none', '|', (u.bio ?? '').replaceAll('\n', ' ').slice(0, 140));
  });
  await sheet(name, got.map(([r, f], i) => [`${refs[i]} ${r.id}`, f]), 640, 460, 3);
}

async function crop(name, refs) {
  const sharp = loadSharp();
  const cells = [];
  for (const ref of refs) {
    const [s, i, box] = ref.split(':');
    const parts = (box ?? '').split(',').map(Number);
    const [x0, y0, x1, y1] = parts;
    if (parts.length !== 4 || !(x0 >= 0 && y0 >= 0 && x0 < x1 && y0 < y1 && x1 <= 1 && y1 <= 1)) fail(`${ref}: the part must be x0,y0,x1,y1 with fractions from 0 to 1`);
    const [, f] = await big(`${s}:${i}`);
    const { width, height } = await sharp(f).metadata();
    const [left, top] = [Math.trunc(x0 * width), Math.trunc(y0 * height)];
    const part = { left, top, width: Math.max(1, Math.trunc(x1 * width) - left), height: Math.max(1, Math.trunc(y1 * height) - top) };
    cells.push([ref, await sharp(f).extract(part).resize(620, 430, { fit: 'inside' }).png().toBuffer()]);
  }
  await sheet(name, cells, 620, 430, 3);
}

async function types(name, names) {
  const [photos, library] = [parsePhotos(lib), parseLibrary(lib)];
  const cells = names.flatMap((t) => {
    const e = library[t] ?? fail(`unknown type ${t}`);
    const places = [['top', e.hero], ['About', e.about], ...[0, 1, 2].map((i) => [`g${i + 1}`, e.gallery?.[i]])];
    return places.map(([k, id]) => [`${t.slice(0, 18)} ${k}`, id]);
  });
  const files = await mapLimit(cells, 8, ([, id]) => id && picture(`https://images.unsplash.com/${photos[id].split('|')[0]}?w=400&q=70&fm=jpg`, `${id}_t`));
  await sheet(name, cells.map(([text], i) => [text, files[i]]), 230, 155, 5);
}

const [command, sheetName, ...args] = process.argv.slice(2);
const commands = { search, zoom, crop, types };
if (!Object.hasOwn(commands, command ?? '') || !sheetName || !args.length) fail('usage: review.mjs search|zoom|crop|types <sheet> ... (see the top of this file)');
await commands[command](sheetName, args);
