/**
 * Helpers for capturing real app screens for the promo videos (LOCAL stack
 * only). A phone of 360 × 640 CSS px at 2× gives 720 × 1280 stills: exactly
 * the scene's app screen (360 × 640 units), so a still fills it 1:1 and a
 * tap's CSS position is its position in the scene.
 *
 *   const cap = await capture();                 // browser + taps log
 *   const page = await cap.page(user, 'life');   // signed in, clean
 *   await cap.snap(page, 'life', 'feed');        // shots/life/feed.webp
 *   await cap.tap(page, 'life', 'post', locator) // logs the tap, then taps
 *   await cap.close();                           // writes shots/taps.js
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium, devices } = createRequire(path.join(here, '../../../package.json'))('playwright');
export const WEB = 'http://localhost:3002';
export const SHOTS = path.join(here, 'shots');

// What a phone in a promo wouldn't show: the help/AI bubbles, the Next.js dev
// badge, the "Enable notifications" prompt and the cookie notice.
const CLEAN = `
  try { localStorage.setItem('nodbusiness_push_banner_dismissed', '1'); localStorage.setItem('nodbusiness_cookie_notice', 'dismissed'); } catch {}
  const css = 'button[aria-label="Page guide"],button[aria-label="Nodbusiness AI"],nextjs-portal{display:none!important} *{caret-color:transparent!important}';
  const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s); };
  if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
`;
export const PHONE = {
  userAgent: devices['iPhone 13'].userAgent,
  viewport: { width: 360, height: 640 }, screen: { width: 360, height: 640 },
  deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  geolocation: { latitude: 8.9956, longitude: 38.7869 }, permissions: ['geolocation'],
  locale: 'en-US', timezoneId: 'Africa/Addis_Ababa', reducedMotion: 'reduce',
};

/**
 * Next.js refuses to optimise images from localhost (a security default), so
 * on the LOCAL stack uploaded photos would not show. Answer those optimiser
 * requests with the original file. Production is not affected.
 */
async function serveLocalImages(ctx) {
  await ctx.route(/\/_next\/image\?/, async (route) => {
    const src = new URL(route.request().url()).searchParams.get('url') || '';
    if (!/^http:\/\/localhost:3001\/uploads\//.test(src)) return route.continue();
    const res = await fetch(src);
    if (!res.ok) return route.continue();
    await route.fulfill({ status: 200, contentType: res.headers.get('content-type') || 'image/jpeg', body: Buffer.from(await res.arrayBuffer()) });
  });
}

export async function signIn(page, email, pw) {
  await page.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel(/email/i).first().fill(email);
  await page.getByLabel(/^password/i).first().fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((x) => !x.pathname.startsWith('/login'), { timeout: 30000 });
}

/** Waits until the page is still: network idle, fonts and images loaded, no animation running. */
export async function settle(page, ms = 400) {
  // Capped: a page with a YouTube player never goes quiet here (YouTube is not
  // reachable from the capture computer), and 30 s per still adds up.
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
  });
  await page.waitForTimeout(ms);
}

/** Scrolls by `dy` CSS px over `ms` with an ease-in-out, one step per frame (like a finger flick). */
export async function smoothScroll(page, dy, ms = 1200, target = null) {
  await page.evaluate(async ([dy, ms, sel]) => {
    const box = sel ? document.querySelector(sel) : null;
    const get = () => (box ? box.scrollTop : window.scrollY);
    const set = (y) => (box ? (box.scrollTop = y) : window.scrollTo(0, y));
    const from = get();
    const t0 = performance.now();
    await new Promise((done) => {
      const step = (now) => {
        const x = Math.min(1, (now - t0) / ms);
        const e = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
        set(from + dy * e);
        if (x < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }, [dy, ms, target]);
}

export async function capture() {
  const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
  const taps = fs.existsSync(path.join(SHOTS, 'taps.json')) ? JSON.parse(fs.readFileSync(path.join(SHOTS, 'taps.json'), 'utf8')) : {};
  const problems = [];
  const api = {
    taps, problems,
    /** A fresh page signed in as `user` ({ email, pw }), with the promo clean-ups. */
    /** A signed-in page; `opts` overrides the phone (e.g. a computer viewport). */
    async page(user, opts = {}) {
      // Signs in fresh each time: refresh tokens rotate, so a saved session can't be reused.
      let state;
      {
        const ctx = await browser.newContext(PHONE);
        await ctx.addInitScript(CLEAN);
        const p = await ctx.newPage();
        await signIn(p, user.email, user.pw);
        state = await ctx.storageState();
        await ctx.close();
      }
      const ctx = await browser.newContext({ ...PHONE, ...opts, storageState: state });
      await ctx.addInitScript(CLEAN);
      await serveLocalImages(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message.split('\n')[0]}`));
      // PROMO_DEBUG: print what differed when React could not hydrate a page (the +/- lines).
      if (process.env.PROMO_DEBUG) page.on('pageerror', (e) => {
        if (/ydrat/.test(e.message)) console.log(`  hydration diff on ${page.url()}:\n${e.message.split('\n').filter((l) => /^\s*[+-] /.test(l)).slice(0, 30).join('\n')}`);
      });
      return page;
    },
    /** A signed-out page (a new visitor), with the promo clean-ups. */
    async guest(opts = {}) {
      const ctx = await browser.newContext({ ...PHONE, ...opts });
      await ctx.addInitScript(CLEAN);
      await serveLocalImages(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message.split('\n')[0]}`));
      return page;
    },
    /**
     * Saves the screen as shots/<shot>/<name>.webp (720 × 1280).
     * full: true saves the whole page instead (for smooth scrolls), and its height in units.
     */
    async snap(page, shot, name, o = {}) {
      await settle(page, o.wait ?? 400);
      const dir = path.join(SHOTS, shot);
      fs.mkdirSync(dir, { recursive: true });
      const png = path.join(dir, `${name}.png`);
      // A full page is cut at 8000 px tall (WebP's limit is 16383 pictures px, 2 per px).
      const fullH = o.full ? await page.evaluate(() => document.documentElement.scrollHeight) : 0;
      const clip = o.full && fullH > (o.maxH ?? 8000) ? { x: 0, y: 0, width: 360, height: o.maxH ?? 8000 } : undefined;
      await page.screenshot({ path: png, fullPage: !!o.full, clip, animations: 'disabled', caret: 'hide' });
      // How far the page is scrolled, so a slide between two stills moves exactly as the page did.
      (taps[shot] ||= {})[`${name}:y`] = Math.round(await page.evaluate(() => window.scrollY));
      const webp = path.join(dir, `${name}.webp`);
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', String(o.quality ?? 80), webp]);
      fs.rmSync(png);
      if (o.full) {
        (taps[shot] ||= {})[`${name}:height`] = clip ? clip.height : fullH;
      }
      return webp;
    },
    /** Remembers where `loc` is (its centre, in units), optionally taps it. */
    async mark(page, shot, name, loc, o = {}) {
      await loc.waitFor({ state: 'visible', timeout: 20000 });
      if (o.scroll !== false) await loc.scrollIntoViewIfNeeded();
      const b = await loc.boundingBox();
      if (!b) throw new Error(`${shot}/${name}: no box`);
      (taps[shot] ||= {})[name] = [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
      // box: true also keeps its rectangle [x, y, width, height], for laying a picture into it.
      if (o.box) taps[shot][`${name}:box`] = [b.x, b.y, b.width, b.height].map(Math.round);
      return b;
    },
    async tap(page, shot, name, loc, o = {}) {
      await api.mark(page, shot, name, loc, o);
      await loc.tap();
    },
    /**
     * Records the real screen (Chrome's screencast, 720 × 1280 pictures) until
     * stop(); saves it as shots/<shot>/<name>/0001.webp … at `fps`, for a
     * `seq` frame in scenes/real.js. Keep recordings short: each picture is a file.
     */
    async record(page, shot, name, o = {}) {
      const fps = o.fps ?? 24;
      const cdp = await page.context().newCDPSession(page);
      const got = [];
      cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
        got.push({ t: metadata.timestamp, data });
        await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 720, maxHeight: 1280, everyNthFrame: 1 });
      const start = Date.now() / 1000;
      return {
        async stop() {
          await page.waitForTimeout(150);
          await cdp.send('Page.stopScreencast');
          await cdp.detach().catch(() => {});
          if (!got.length) throw new Error(`${shot}/${name}: nothing recorded`);
          const t0 = Math.min(start, got[0].t), t1 = Date.now() / 1000;
          const dir = path.join(SHOTS, shot, name);
          fs.rmSync(dir, { recursive: true, force: true });
          fs.mkdirSync(dir, { recursive: true });
          const n = Math.max(1, Math.round((t1 - t0) * fps));
          let k = 0;
          for (let j = 0; j < n; j++) {
            const at = t0 + j / fps;
            while (k + 1 < got.length && got[k + 1].t <= at) k++;
            const jpg = path.join(dir, 'tmp.jpg');
            fs.writeFileSync(jpg, Buffer.from(got[k].data, 'base64'));
            execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', jpg, '-vf', 'scale=720:1280', '-c:v', 'libwebp', '-quality', String(o.quality ?? 72), path.join(dir, `${String(j + 1).padStart(4, '0')}.webp`)]);
            fs.rmSync(jpg);
          }
          (taps[shot] ||= {})[`${name}:frames`] = n;
          return n;
        },
      };
    },
    async close() {
      await browser.close();
      fs.mkdirSync(SHOTS, { recursive: true });
      fs.writeFileSync(path.join(SHOTS, 'taps.json'), `${JSON.stringify(taps, null, 1)}\n`);
      // The scenes are opened from file://, where fetch() is not allowed, so the taps also go in a script.
      fs.writeFileSync(path.join(SHOTS, 'taps.js'), `/* Generated by scripts/promo/real/capture.mjs: where each tap is, in app-screen units. */\nwindow.REAL_TAPS = ${JSON.stringify(taps)};\n`);
      if (problems.length) console.log(`Page errors:\n  ${problems.join('\n  ')}`);
    },
  };
  return api;
}
