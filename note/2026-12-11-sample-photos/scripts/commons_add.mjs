#!/usr/bin/env node
// Write the Wikimedia Commons and Flickr sample photos into frontend-next/lib/sampleCommonsPhotos.ts.
//
// Inputs (both in Git):
// - picks_commons.mjs: C[type][item] = 'wm-<page id>' (Commons) or 'fl-<photo id>' (Flickr, found through
//   Openverse), the photo chosen after viewing it;
// - ../commons_photos.json: each photo's record (Commons: file path, width, author, licence, licence address,
//   file page; Flickr: server, id, secret, owner, width, author, licence, licence address, photo page), saved
//   when it was chosen.
//
// Checks (the run stops and changes nothing if one fails):
// - the licence is public domain, CC0, CC BY or CC BY-SA (never NC or ND; DECISIONS 2026-12-14 "Wikimedia
//   Commons sample photos");
// - the record has an author and, except for public domain and CC0, a licence address;
// - the business type exists in the library, and the item has no Unsplash photo there;
// - a photo is used at most once per type (with the type's Unsplash photos).
//
// It is safe to run again; it changes nothing the second time.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, LIB, REPO, fail, js, parseLibrary, read, readJson, sortedEntries } from './common.mjs';
import { C } from './picks_commons.mjs';

const OUT = path.join(REPO, 'frontend-next/lib/sampleCommonsPhotos.ts');
const LICENCE = /^(Public domain|CC0( 1\.0)?|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0))$/;
const NO_URL_NEEDED = /^(Public domain|CC0( 1\.0)?)$/;
const PATH = /^[0-9a-f]\/[0-9a-f]{2}\/[^/?#\s]+\.(jpe?g|png)$/i;

const REC = readJson(path.join(HERE, '..', 'commons_photos.json'));
const lib = parseLibrary(read(LIB));
const errors = [];
const [photos, flickr, items] = [{}, {}, {}];

for (const [t, picks] of Object.entries(C)) {
  if (!Object.hasOwn(lib, t)) {
    errors.push(`unknown type ${t}`);
    continue;
  }
  const e = lib[t];
  const used = new Set([e.hero, e.about, ...(e.gallery ?? []), ...Object.values(e.items ?? {})]);
  const taken = new Set(Object.keys(e.items ?? {}).map((k) => k.toLowerCase()));
  for (const [item, id] of Object.entries(picks)) {
    const r = REC[id];
    if (!r) {
      errors.push(`${t} / ${item}: no record for ${id}`);
      continue;
    }
    if (taken.has(item.toLowerCase())) errors.push(`${t} / ${item}: already has an Unsplash photo`);
    if (used.has(id)) errors.push(`${t} / ${item}: photo ${id} is already used in this type`);
    used.add(id);
    if (!LICENCE.test(r.license)) errors.push(`${id}: licence ${r.license} is not allowed`);
    if (!r.author.trim()) errors.push(`${id}: no author`);
    if (!NO_URL_NEEDED.test(r.license) && !r.licenseUrl.startsWith('https://creativecommons.org/')) errors.push(`${id}: no licence address`);
    const flickrId = /^fl-(\d+)$/.exec(id)?.[1];
    if (flickrId) {
      if (r.id !== flickrId || !/^\d+$/.test(r.server) || !/^[0-9a-f]+$/.test(r.secret) || !String(r.owner ?? '').trim()) {
        errors.push(`${id}: incomplete Flickr record`);
      }
      flickr[id] = r;
    } else if (!PATH.test(r.path ?? '')) {
      errors.push(`${id}: unexpected file path ${r.path}`);
    } else {
      photos[id] = r;
    }
    (items[t] ??= {})[item] = id;
  }
}

if (errors.length) fail(errors.join('\n'));

const credit = (r) => `author: ${js(r.author)}, license: ${js(r.license)}, licenseUrl: ${js(r.licenseUrl)}`;
const lines = (o, line) => sortedEntries(o).map(([k, v]) => `  ${js(k)}: { ${line(v)} },\n`).join('');
const blocks = {
  'COMMONS_PHOTOS: Record<string, CommonsPhoto>': lines(photos, (r) => `path: ${js(r.path)}, width: ${Math.trunc(r.width)}, ${credit(r)}`),
  // Flickr's own names for the parts of the photo's public address.
  'FLICKR_PHOTOS: Record<string, FlickrPhoto>': lines(flickr, (r) =>
    `${['server', 'id', 'secret', 'owner'].map((part) => `${part}: ${js(String(r[part]))}, `).join('')}width: ${Math.min(1024, Math.trunc(r.width))}, ${credit(r)}`),
  'COMMONS_ITEMS: Record<string, Record<string, string>>': lines(items, (v) => sortedEntries(v).map(([a, b]) => `${js(a)}: ${js(b)}`).join(', ')),
};
let out = read(OUT);
for (const [name, body] of Object.entries(blocks)) {
  const start = `export const ${name} = {\n`;
  const from = out.indexOf(start) + start.length;
  if (from < start.length) fail(`${name} is missing in sampleCommonsPhotos.ts`);
  out = out.slice(0, from) + body + out.slice(out.indexOf('};\n', from));
}
fs.writeFileSync(OUT, out);
const total = Object.values(items).reduce((n, v) => n + Object.keys(v).length, 0);
console.log(`${total} items, ${Object.keys(photos).length} Commons photos, ${Object.keys(flickr).length} Flickr photos`);
