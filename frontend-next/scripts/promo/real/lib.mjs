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
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
  });
  await page.waitForTimeout(ms);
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
      await page.screenshot({ path: png, fullPage: !!o.full, animations: 'disabled', caret: 'hide' });
      // How far the page is scrolled, so a slide between two stills moves exactly as the page did.
      (taps[shot] ||= {})[`${name}:y`] = Math.round(await page.evaluate(() => window.scrollY));
      const webp = path.join(dir, `${name}.webp`);
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', String(o.quality ?? 80), webp]);
      fs.rmSync(png);
      if (o.full) {
        const h = await page.evaluate(() => document.documentElement.scrollHeight);
        (taps[shot] ||= {})[`${name}:height`] = h;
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
      return b;
    },
    async tap(page, shot, name, loc, o = {}) {
      await api.mark(page, shot, name, loc, o);
      await loc.tap();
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
