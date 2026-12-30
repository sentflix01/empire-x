#!/usr/bin/env node
// Add one batch of gallery, About or top-photo replacements to picks_added.mjs and added_photos.json.
//
//   apply_batch.mjs <rows.json>     (S = the working folder used by review.mjs)
//
// rows.json: {"batch": 107, "rows": [["Type", slot, "search-slug", index, "photo id", "what it shows now", "what it showed"], ...]}
// slot is 1-3 for a gallery place, "about", or "hero" for the top photo. Run add_items.mjs afterwards. A place
// that was replaced before keeps one entry (first photo -> newest photo), and the library is set back to that
// first photo so add_items.mjs can swap it. Stops without changing anything if a row does not match. Start from
// a clean checkout of the four files.
import fs from 'node:fs';
import path from 'node:path';
import { ADDED_JSON, HERE, LIB, escapeRegExp, fail, js, read, readJson, workFolder } from './common.mjs';
import { G } from './picks_added.mjs';

const S = workFolder();
const PICKS = path.join(HERE, 'picks_added.mjs');
if (!process.argv[2]) fail('usage: apply_batch.mjs <rows.json>');
const job = readJson(process.argv[2]);
let picks = read(PICKS);
let lib = read(LIB);
const rec = readJson(ADDED_JSON);

/** Where the entries of `export const <name> = {` start and end. */
function block(name) {
  const m = new RegExp(`^export const ${name} = \\{\\n`, 'm').exec(picks);
  const start = m.index + m[0].length;
  return [start, picks.indexOf('\n}', start) + 1];
}

/** {"a": "b", "c": "d"} on one line, as the entries are written by hand. */
const inline = (o) => `{${Object.entries(o).map(([k, v]) => `${js(k)}: ${js(v)}`).join(', ')}}`;
/** Text for a line comment: a line break in it would end the comment. */
const oneLine = (s) => String(s).replace(/\s+/g, ' ');

for (const [t, slot, slug, i, id, now, was] of job.rows) {
  if (![1, 2, 3, 'about', 'hero'].includes(slot)) fail(`${t}: unknown place ${slot}`);
  const r = readJson(`${S}/cache/${slug}.json`).results[i];
  if (r?.id !== id) fail(`${t}: ${slug}:${i} is ${r?.id}, not ${id}`);
  if (lib.includes(`"${id}"`)) fail(`${id} is already in the library`);
  const line = new RegExp(`^  "${escapeRegExp(t)}": \\{ hero.*$`, 'm').exec(lib)?.[0] ?? fail(`unknown type ${t}`);
  rec[id] = { raw: r.urls.raw, name: r.user.name, username: r.user.username, download_location: r.links.download_location, search: slug };
  const name = { hero: 'H', about: 'B' }[slot] ?? 'G';
  const [start, end] = block(name);
  const body = picks.slice(start, end);
  const old = name === 'G'
    ? [.../gallery: \[(.*?)\]/.exec(line)?.[1].matchAll(/"([\w-]+)"/g) ?? []][slot - 1]?.[1]
    : new RegExp(`${slot}: "([\\w-]+)"`).exec(line)?.[1];
  if (!old) fail(`${t}: no photo at place ${slot}`);
  let value = js(`id:${id}`);
  if (name === 'G') {
    const have = { ...G[t] };
    const first = Object.keys(have).find((k) => have[k] === `id:${old}`) ?? old;
    have[first] = `id:${id}`;
    G[t] = have;
    value = inline(have);
    if (first !== old) lib = lib.replace(line, () => line.replace(`"${old}"`, `"${first}"`));
  }
  const entry = new RegExp(`^  "${escapeRegExp(t)}": .*$`, 'm').exec(body);
  const text = `  // Was "${old}", ${oneLine(was)}: now ${oneLine(now)} (batch ${job.batch}).\n  ${js(t)}: ${value},`;
  picks = picks.slice(0, start)
    + (entry ? body.slice(0, entry.index) + text + body.slice(entry.index + entry[0].length) : `${text}\n${body}`)
    + picks.slice(end);
  console.log(`${t} ${slot}: ${old} -> ${id}`);
}

// The edited file must still load before anything is written.
await import(`data:text/javascript;base64,${Buffer.from(picks).toString('base64')}`);
fs.writeFileSync(PICKS, picks);
fs.writeFileSync(LIB, lib);
fs.writeFileSync(ADDED_JSON, `${JSON.stringify(rec, null, 1)}\n`);
