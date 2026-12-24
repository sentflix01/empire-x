#!/usr/bin/env node
/**
 * Renders the wordless promo videos (decision "Promo videos load when
 * visible", project-brain/DECISIONS.md) from the scenes in ./scenes.
 *
 *   node scripts/promo/render.mjs                 # every scene
 *   node scripts/promo/render.mjs banner          # one scene
 *   node scripts/promo/render.mjs landing --preview 2,5,11 --out /some/dir
 *                                                  # PNG stills only
 *   node scripts/promo/render.mjs customer --subs  # subtitle tracks only
 *
 * Each scene draws a frame for any time t (window.setTime), so Playwright
 * steps through it frame by frame and ffmpeg encodes the frames. Output goes
 * to public/promo/<scene>-<w>x<h>-<version>.mp4 plus a -poster.webp (and, for
 * the guide, builder and audience videos, <scene>-<version>.en.vtt subtitles,
 * plus a track per language in `subs`, e.g. .am.vtt, from copy.js),
 * and every file must fit its size budget; the encoder lowers quality step by
 * step until it does. When a scene changes, bump its version and update
 * lib/promoAssets.ts (old names stay cached in browsers and the service worker).
 *
 * H.264 only: for these flat graphics it is smaller than VP9 at the same look,
 * and every browser plays it.
 *
 * Needs ffmpeg with libx264 and libwebp, and Playwright's Chromium
 * (or PROMO_CHROMIUM=/path/to/chrome).
 */
/* global process, console, window */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../public/promo');
const LANG = 'en';
const KB = 1024;

const SCENES = {
  // Full step-by-step guide; downloads only when someone taps "Watch how it works".
  // v5: real app screens (scenes/guideReal.js), same flow as v4.
  guide: {
    version: 'v5', css: [360, 640], scale: 2, fps: 30, poster: 6.0, captions: true,
    renditions: [{ w: 720, h: 1280, budget: 4500 * KB }, { w: 480, h: 854, budget: 2400 * KB }],
  },
  // Owner side only: build from pieces and change any part, any time. Opens from
  // the landing page's "Build, edit & sell your way" button.
  // v3: real app screens (scenes/builderReal.js), same flow as v2.
  builder: {
    version: 'v3', css: [360, 640], scale: 2, fps: 30, poster: 60.0, captions: true,
    renditions: [{ w: 720, h: 1280, budget: 4500 * KB }, { w: 480, h: 854, budget: 2400 * KB }],
  },
  // The Selam Café story in the real app; opens from "See it in action: Selam Café".
  story: {
    version: 'v2', css: [360, 640], scale: 2, fps: 30, poster: 5.0, captions: true,
    renditions: [{ w: 720, h: 1280, budget: 3000 * KB }, { w: 480, h: 854, budget: 1600 * KB }],
  },
  // Audience videos (14 Dec 2026), real app screens; budgets keep the guide's
  // bytes per second (about 27 KB/s at 720 px, 14.5 KB/s at 480 px).
  // 1 · Get started (anyone): join, feeds, profile, business, a website with a video.
  start: {
    // v2 (21 Dec 2026): opens on the promise (hook), so the poster is that frame.
    // v3 (22 Dec 2026): the per-post switch instead of likes; business and website re-recorded.
    version: 'v3', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 5400 * KB }, { w: 480, h: 854, budget: 2900 * KB }],
  },
  // Feature clips (22 Dec 2026): 30–60 s each, one group of features, shown in the
  // landing page's "More features" row. Same bytes per second as the audience videos.
  selling: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 1700 * KB }, { w: 480, h: 854, budget: 900 * KB }],
  },
  try: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 1700 * KB }, { w: 480, h: 854, budget: 900 * KB }],
  },
  safe: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 1700 * KB }, { w: 480, h: 854, budget: 900 * KB }],
  },
  kinds: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 1700 * KB }, { w: 480, h: 854, budget: 900 * KB }],
  },
  track: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 1700 * KB }, { w: 480, h: 854, budget: 900 * KB }],
  },
  // 2 · For business owners: templates, from scratch, live changes, a second business, selling.
  owner: {
    // v2 (21 Dec 2026): opens on the promise (hook), so the poster is that frame.
    // v3 (21 Dec 2026): the café part is recorded on the Live preview too (o2-cafe).
    version: 'v3', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 6600 * KB }, { w: 480, h: 854, budget: 3500 * KB }],
  },
  customer: {
    // v2 (21 Dec 2026): opens on the promise (hook), so the poster is that frame.
    version: 'v2', css: [360, 640], scale: 2, fps: 30, poster: 1.5, captions: true, subs: ['am'],
    renditions: [{ w: 720, h: 1280, budget: 7100 * KB }, { w: 480, h: 854, budget: 3800 * KB }],
  },
  landing: {
    version: 'v4', css: [360, 640], scale: 2, fps: 30, poster: 18.6,
    renditions: [{ w: 720, h: 1280, budget: 2000 * KB }, { w: 480, h: 854, budget: 1100 * KB }],
  },
  // Wordless, about 15 s; plays in the landing hero on tall phones and tablets
  // (decision 2026-12-21). Small budgets: it is the first video a phone visitor loads.
  teaser: {
    version: 'v1', css: [360, 640], scale: 2, fps: 30, poster: 10.0,
    renditions: [{ w: 720, h: 1280, budget: 600 * KB }, { w: 480, h: 854, budget: 350 * KB }],
  },
  // Wordless; plays small behind the feed banner's own text.
  banner: {
    version: 'v2', css: [640, 240], scale: 2, fps: 30, poster: 6.5,
    renditions: [{ w: 1280, h: 480, budget: 400 * KB }, { w: 640, h: 240, budget: 200 * KB }],
  },
};

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const names = args.filter((a, i) => !a.startsWith('--') && !['--preview', '--out'].includes(args[i - 1]));
const preview = flag('--preview')?.split(',').map(Number);
const previewDir = flag('--out') ?? os.tmpdir();

const subsOnly = args.includes('--subs');

const stamp = (x) => new Date(x * 1000).toISOString().slice(11, 23);
/**
 * Writes <name>-<version>.en.vtt and, for each language in cfg.subs, a
 * translated track with the same timings (copy.js <lang>.cap, keyed). The
 * picture's own words (the opening promise, the "Start free" chip and card)
 * are English in the frame, so a translated track carries them too. Translated
 * cues sit at the top of the frame, clear of the burned-in English subtitles.
 */
async function writeSubs(page, name, cfg, captions) {
  const write = (lang, cues, settings = '') => {
    const vtt = `WEBVTT\n\n${cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}${settings}\n${c.text}\n`).join('\n')}`;
    const file = path.join(outDir, `${name}-${cfg.version}.${lang}.vtt`);
    fs.writeFileSync(file, vtt);
    console.log(`${path.relative(process.cwd(), file)}  ${cues.length} cues`);
  };
  write(LANG, captions);
  for (const lang of cfg.subs || []) {
    const cues = await page.evaluate(([lang, caps]) => {
      const get = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), window.COPY[lang]);
      const plain = (x) => String(x).replace(/\*\*/g, '');
      const missing = [];
      const text = (key) => { const v = get(key); if (v == null) missing.push(key); return v == null ? null : plain(v); };
      const out = caps.map((c) => ({ start: c.start, end: c.end, text: text(c.key) }));
      for (const s of window.SCREEN_TEXT || []) {
        const parts = [s.key, ...(s.extra || [])].map(text);
        out.push({ start: s.start, end: s.end, text: parts.filter(Boolean).join('\n') });
      }
      return { cues: out.filter((c) => c.text).sort((a, b) => a.start - b.start), missing };
    }, [lang, captions]);
    if (cues.missing.length) throw new Error(`${name}: no ${lang} words for ${cues.missing.join(', ')} (copy.js)`);
    write(lang, cues.cues, ' line:3% position:50% size:92% align:center');
  }
}

const ffmpeg = (a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });

async function frames(page, name, cfg, times, dir) {
  await page.goto(`${pathToFileURL(path.join(here, 'scenes', `${name}.html`)).href}?lang=${LANG}`);
  await page.evaluate(() => window.READY);
  const files = [];
  for (const [i, t] of times.entries()) {
    await page.evaluate((x) => window.setTime(x), t);
    const file = path.join(dir, `f${String(i).padStart(4, '0')}.png`);
    await page.screenshot({ path: file });
    files.push(file);
  }
  return files;
}

function encode(dir, cfg, r) {
  const file = path.join(outDir, `${cfg.name}-${r.w}x${r.h}-${cfg.version}.mp4`);
  const scale = `scale=${r.w}:${r.h}:flags=lanczos,format=yuv420p`;
  // Constant-quality encodes; the loop raises CRF until the file fits.
  for (let crf = 25; crf <= 51; crf += 3) {
    const codec = ['-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', String(crf), '-profile:v', 'high', '-movflags', '+faststart'];
    ffmpeg(['-framerate', String(cfg.fps), '-i', path.join(dir, 'f%04d.png'), '-vf', scale, ...codec, '-an', file]);
    const size = fs.statSync(file).size;
    if (size <= r.budget) return { file, size, crf };
  }
  throw new Error(`${file} does not fit ${r.budget} bytes`);
}

// PROMO_CHROMIUM points at a Chromium binary when Playwright's own is not installed.
const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
try {
  for (const name of names.length ? names : Object.keys(SCENES)) {
    const cfg = { ...SCENES[name], name };
    if (!SCENES[name]) throw new Error(`unknown scene ${name}`);
    const context = await browser.newContext({ viewport: { width: cfg.css[0], height: cfg.css[1] }, deviceScaleFactor: cfg.scale });
    const page = await context.newPage();
    const duration = await page.goto(`${pathToFileURL(path.join(here, 'scenes', `${name}.html`)).href}?lang=${LANG}`).then(() => page.evaluate(async () => { await window.READY; return window.DURATION; }));
    const captions = cfg.captions ? await page.evaluate(() => window.CAPTIONS) : null;

    if (subsOnly) {
      if (captions) await writeSubs(page, name, cfg, captions);
      await context.close();
      continue;
    }
    if (preview) {
      fs.mkdirSync(previewDir, { recursive: true });
      const dir = fs.mkdtempSync(path.join(previewDir, `${name}-`));
      await frames(page, name, cfg, preview, dir);
      console.log(`${name}: stills for t = ${preview.join(', ')} in ${dir}`);
      await context.close();
      continue;
    }

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `promo-${name}-`));
    const count = Math.round(duration * cfg.fps);
    const times = Array.from({ length: count }, (_, i) => i / cfg.fps);
    await frames(page, name, cfg, times, dir);
    fs.mkdirSync(outDir, { recursive: true });
    // The subtitle tracks read COPY from the page, so they are written before it closes.
    if (captions) await writeSubs(page, name, cfg, captions);
    await context.close();

    const posterFrame = path.join(dir, `f${String(Math.round(cfg.poster * cfg.fps)).padStart(4, '0')}.png`);
    for (const r of cfg.renditions) {
      const { file, size, crf } = encode(dir, cfg, r);
      console.log(`${path.relative(process.cwd(), file)}  ${(size / KB).toFixed(0)} KB  crf ${crf}`);
      const poster = path.join(outDir, `${name}-${r.w}x${r.h}-${cfg.version}-poster.webp`);
      ffmpeg(['-i', posterFrame, '-vf', `scale=${r.w}:${r.h}:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', poster]);
      console.log(`${path.relative(process.cwd(), poster)}  ${(fs.statSync(poster).size / KB).toFixed(0)} KB`);
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
} finally {
  await browser.close();
}
