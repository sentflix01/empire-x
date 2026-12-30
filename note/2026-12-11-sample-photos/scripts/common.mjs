// Shared by the sample-photo scripts in this folder: file paths, the generated library's format,
// curl calls and contact sheets. Node 22 or later; nothing to install beyond frontend-next's own packages.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { promisify } from 'node:util';

export const HERE = import.meta.dirname;
export const REPO = path.resolve(HERE, '..', '..', '..');
export const LIB = path.join(REPO, 'frontend-next/lib/samplePhotoLibrary.ts');
export const CRED = path.join(REPO, 'frontend-next/lib/samplePhotoCredits.ts');
export const ADDED_JSON = path.join(HERE, '..', 'added_photos.json');
/** The start every ixid of ours shares; the library keeps only what follows it. */
export const PREFIX = 'M3wxMTU5MzQ2fDB8MXxzZWFyY2h8';

export const js = (s) => JSON.stringify(s);
export const read = (f) => fs.readFileSync(f, 'utf8');
export const readJson = (f) => JSON.parse(read(f));
export const slug = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const sortedEntries = (o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** Stop with a message and exit code 1. */
export function fail(message) {
  console.error(message);
  process.exit(1);
}

/** The working folder: cache/, thumbs/, sheets/, rev/ (outside Git). */
export function workFolder() {
  if (!process.env.S) fail('Set S to a working folder outside Git first.');
  return process.env.S;
}

/**
 * Runs curl and returns its output as a Buffer. curl is used rather than fetch because it follows the
 * environment's proxy, which adds the Unsplash key; the scripts never see the key.
 */
export async function curl(...args) {
  const { stdout } = await promisify(execFile)('curl', args, { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
  return stdout;
}

/** The last x-ratelimit-remaining value in response headers, if any. */
export const remaining = (headers) => [...headers.matchAll(/x-ratelimit-remaining:\s*(\d+)/gi)].at(-1)?.[1];

/** Runs fn over items, at most `limit` at a time, keeping the order. */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }));
  return out;
}

// ── The generated library ───────────────────────────────────────────────────

const LIB_BLOCK = /(export const SAMPLE_PHOTO_LIBRARY: Record<string, TypeSamplePhotos> = \{\n)(.*?)(\n\};\n)/s;
const PHOTOS_BLOCK = /(const PHOTOS: Record<string, string> = \{\n)(.*?)(\n\};\n)/s;
const CREDITS_BLOCK = /(= \{\n)(.*?)(\n\};)/s;

/** Replaces the middle part of a block; a function, so "$" in the text is kept as it is. */
const fill = (src, block, body) => src.replace(block, (_, start, _old, end) => start + body + end);

/** Business type -> { hero, about, gallery, items }, from samplePhotoLibrary.ts (one type per line). */
export function parseLibrary(src) {
  const lib = {};
  for (const line of LIB_BLOCK.exec(src)[2].split('\n')) {
    const [, type, body] = /^ {2}("(?:[^"\\]|\\.)*"): (\{.*\}),$/.exec(line);
    lib[JSON.parse(type)] = JSON.parse(body.replace(/(?<=[{,] )(hero|about|gallery|items):/g, '"$1":'));
  }
  return lib;
}

export const parsePhotos = (src) => JSON.parse(`{${PHOTOS_BLOCK.exec(src)[2].replace(/,+$/, '')}}`);

export function parseCredits(src) {
  const credits = {};
  for (const line of CREDITS_BLOCK.exec(src)[2].split('\n')) {
    const [, id, name, username] = /^ {2}("[^"]+"): \{ name: ("(?:[^"\\]|\\.)*"), username: ("[^"]+") \},$/.exec(line);
    credits[JSON.parse(id)] = [JSON.parse(name), JSON.parse(username)];
  }
  return credits;
}

export const photoLines = (photos) => sortedEntries(photos).map(([k, v]) => `  ${js(k)}: ${js(v)},`).join('\n');

export const creditLines = (credits) => sortedEntries(credits)
  .map(([k, [name, username]]) => `  ${js(k)}: { name: ${js(name)}, username: ${js(username)} },`).join('\n');

export const libraryLines = (lib) => Object.entries(lib).map(([type, e]) => {
  const parts = ['hero', 'about'].filter((k) => k in e).map((k) => `${k}: ${js(e[k])}`);
  if (e.gallery) parts.push(`gallery: [${e.gallery.map(js).join(', ')}]`);
  if (e.items && Object.keys(e.items).length) {
    parts.push(`items: { ${Object.entries(e.items).map(([a, b]) => `${js(a)}: ${js(b)}`).join(', ')} }`);
  }
  return `  ${js(type)}: { ${parts.join(', ')} },`;
}).join('\n');

export const writePhotosInto = (src, photos) => fill(src, PHOTOS_BLOCK, photoLines(photos));
export const writeLibraryInto = (src, lib) => fill(src, LIB_BLOCK, libraryLines(lib));
export const writeCreditsInto = (src, credits) => fill(src, CREDITS_BLOCK, creditLines(credits));

/** The parts of an Unsplash image address, and whether it is a plain photo address of ours. */
export function parseRaw(raw) {
  const m = /^https:\/\/images\.unsplash\.com\/((?:flagged\/)?([A-Za-z0-9_-]+))\?ixid=([A-Za-z0-9_-]+)/.exec(raw);
  if (!m) throw new Error(`unexpected image address: ${raw}`);
  const [, imagePath, pid, ixid] = m;
  return { path: imagePath, pid, ixid, plain: ixid.startsWith(PREFIX) && pid.startsWith('photo-'), entry: `${imagePath}|${ixid.slice(PREFIX.length)}` };
}

// ── Contact sheets ──────────────────────────────────────────────────────────

/** sharp from frontend-next, loaded only by the scripts that draw. */
export function loadSharp() {
  try {
    return createRequire(path.join(REPO, 'frontend-next/package.json'))('sharp');
  } catch {
    return fail('sharp is missing: run "npm ci" in frontend-next/ first.');
  }
}

const escapeXml = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** An SVG text label whose top left corner is at x, y. */
export const label = (x, y, text, colour) =>
  `<text x="${x}" y="${y + 10}" font-family="sans-serif" font-size="11" fill="${colour}">${escapeXml(text)}</text>`;

/**
 * Draws pictures and an SVG overlay (labels, boxes) on one JPEG.
 * pictures: [{ image: file path or Buffer, x, y, w, h }]; each is shrunk to fit w x h, never enlarged.
 */
export async function drawSheet(out, { width, height, background, quality, pictures, overlay }) {
  const sharp = loadSharp();
  const layers = await mapLimit(pictures, 8, async ({ image, x, y, w, h }) => ({
    input: await sharp(image).resize(w, h, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer(),
    left: x,
    top: y,
  }));
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${overlay}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width, height, channels: 3, background } }).composite(layers).jpeg({ quality }).toFile(out);
  console.log(out);
}
