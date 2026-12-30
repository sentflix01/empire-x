#!/usr/bin/env node
// Add the item photos (A), hero overrides (H), About overrides (B) and gallery replacements (G) in
// picks_added.mjs to the generated library, in place, and remove the Unsplash item photos listed in D (so
// that a clearer Wikimedia Commons or Flickr photo in picks_commons.mjs can show instead; DECISIONS 2026-12-21).
//
// gen.mjs rebuilds the whole library from picks.mjs and the cached Unsplash search results, which are not
// kept in Git. This script needs no cache: each added photo's record (image address, photographer, download
// link) is in ../added_photos.json. It is safe to run again; it changes nothing the second time.
//
// Checks (the run stops and changes nothing if one fails):
// - the business type exists in the library;
// - the image path is a plain photo path and its ixid has the shared prefix;
// - a photo is used at most once per type (hero, About, gallery and items together).
//
// Writes frontend-next/lib/samplePhotoLibrary.ts and samplePhotoCredits.ts, and $S/pings.json (download
// links of the added photos) when S is set, for ping.mjs.
import fs from 'node:fs';
import { ADDED_JSON, CRED, LIB, fail, parseCredits, parseLibrary, parsePhotos, parseRaw, read, readJson, writeCreditsInto, writeLibraryInto, writePhotosInto } from './common.mjs';
import { A, B, D, G, H } from './picks_added.mjs';

const REC = readJson(ADDED_JSON);
const src = read(LIB);
const cred = read(CRED);
const photos = parsePhotos(src);
const lib = parseLibrary(src);
const credits = parseCredits(cred);
const errors = [];
const pings = {};
const count = { item: 0, hero: 0, about: 0, gallery: 0, removed: 0 };

/** The library entry of a type, or null with an error noted. */
function entryOf(type) {
  if (!Object.hasOwn(lib, type)) {
    errors.push(`unknown type ${type}`);
    return null;
  }
  return lib[type];
}

function idOf(ref) {
  if (!ref.startsWith('id:')) fail(`not an "id:<photo id>" reference: ${ref}`);
  return ref.slice(3);
}

/** Checks a photo for a place whose type already uses `used`; when it passes, records it and calls put(). */
function place(where, id, used, kind, put) {
  const r = REC[id];
  if (!r) return errors.push(`${where}: no record for ${id} in added_photos.json`);
  const { pid, plain, entry } = parseRaw(r.raw);
  if (!plain) return errors.push(`${where}: not a plain photo address`);
  if (used.includes(id)) return errors.push(`${where}: photo ${id} is already used in this type`);
  put();
  photos[id] ??= entry; // keep the ixid already in use
  credits[pid] = [r.name, r.username];
  pings[id] = r.download_location;
  return count[kind]++;
}

for (const [t, items] of Object.entries(A)) {
  const e = entryOf(t);
  if (!e) continue;
  for (const [item, ref] of Object.entries(items)) {
    if (D[t]?.includes(item)) continue; // removed below; the item's photo comes from picks_commons.mjs
    const id = idOf(ref);
    if (e.items?.[item] === id) continue;
    const others = Object.entries(e.items ?? {}).filter(([k]) => k !== item).map(([, v]) => v);
    place(`${t} / ${item}`, id, [e.hero, e.about, ...(e.gallery ?? []), ...others], 'item', () => { (e.items ??= {})[item] = id; });
  }
}

// Hero (H) and About (B) overrides: the photo must not be used elsewhere in the type.
for (const [slot, other, overrides] of [['hero', 'about', H], ['about', 'hero', B]]) {
  for (const [t, ref] of Object.entries(overrides)) {
    const e = entryOf(t);
    if (!e) continue;
    const id = idOf(ref);
    if (e[slot] === id) continue;
    place(`${t} / ${slot}`, id, [e[other], ...(e.gallery ?? []), ...Object.values(e.items ?? {})], slot, () => { e[slot] = id; });
  }
}

// Gallery replacements (G): swap one gallery photo for another, in the same position.
for (const [t, swaps] of Object.entries(G)) {
  const e = entryOf(t);
  if (!e) continue;
  const gallery = e.gallery ?? [];
  for (const [old, ref] of Object.entries(swaps)) {
    const id = idOf(ref);
    if (!gallery.includes(old)) {
      if (!gallery.includes(id)) errors.push(`${t} / gallery: photo ${old} is not in the gallery`);
      continue; // or already replaced
    }
    place(`${t} / gallery`, id, [e.hero, e.about, ...gallery, ...Object.values(e.items ?? {})], 'gallery', () => { gallery[gallery.indexOf(old)] = id; });
  }
}

// Removed Unsplash item photos (D): the item keeps its name; commons_add.mjs gives it a Commons or Flickr photo.
for (const [t, names] of Object.entries(D)) {
  const e = entryOf(t);
  if (!e?.items) continue;
  for (const item of names) {
    if (e.items[item]) count.removed++;
    delete e.items[item];
  }
  if (!Object.keys(e.items).length) delete e.items;
}

if (errors.length) fail(errors.join('\n'));

fs.writeFileSync(LIB, writeLibraryInto(writePhotosInto(src, photos), lib));
fs.writeFileSync(CRED, writeCreditsInto(cred, credits));
if (process.env.S) {
  // Merge with the queue already there, so an earlier batch's photos are not dropped before ping.mjs runs.
  const queue = `${process.env.S}/pings.json`;
  fs.writeFileSync(queue, JSON.stringify({ ...(fs.existsSync(queue) ? readJson(queue) : {}), ...pings }, null, 1));
}
console.log(`${count.item} item photos added; ${count.hero} hero photos replaced; ${count.about} About photos replaced; `
  + `${count.gallery} gallery photos replaced; ${count.removed} item photos removed; ${Object.keys(photos).length} photos in the library`);
