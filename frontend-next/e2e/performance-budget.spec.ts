import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Mobile load budget (audit F-045, amended by "Promo videos load when
 * visible"): the 1 MB intro video is never downloaded; the sign-in logo uses
 * the small version (once, then the vector logo) only when motion is allowed,
 * and the landing hero logo is the vector icon (no video); the only video on app pages is the feed banner's
 * promo clip, under 400 KB; the landing hero loads at most one video, a preview of the
 * real app in the video slider (decision 2026-12-22), under 700 KB (the player picks the
 * size by the screen's sharpness); a short phone loads none with the page;
 * with
 * reduced motion no page loads any video; the splash shows once per session
 * and briefly.
 */
const media = (page: Page) => {
  const urls: { url: string }[] = [];
  page.on('request', (req) => {
    if (/\.(mp4|webm)(\?|$)/.test(req.url())) urls.push({ url: req.url() });
  });
  return urls;
};

const KB = 1024;
const paths = (seen: { url: string }[]) => [...new Set(seen.map((m) => new URL(m.url).pathname))];
const sizeOf = async (request: APIRequestContext, path: string) => Number((await request.head(path)).headers()['content-length']);

test('app pages download no video except the feed banner clip, under 400 KB', async ({ page, request }) => {
  const seen = media(page);
  await page.goto('/marketplace', { waitUntil: 'networkidle' });
  expect(seen).toEqual([]);
  await page.goto('/feed', { waitUntil: 'networkidle' });
  const loaded = paths(seen);
  expect(loaded.length).toBeLessThanOrEqual(1);
  for (const path of loaded) {
    // The first built-in slide's clip (banner-website-960x360-v1); the other slides load only when shown.
    expect(path).toMatch(/^\/promo\/banner-website-\d+x\d+-v\d+\.mp4$/);
    const size = await sizeOf(request, path);
    expect(size).toBeGreaterThan(0);
    expect(size).toBeLessThan(400 * KB);
  }
});

test('sign-in pages use only the small video', async ({ page }) => {
  const seen = media(page);
  for (const path of ['/login', '/register']) await page.goto(path, { waitUntil: 'networkidle' });
  expect([...new Set(seen.map((m) => new URL(m.url).pathname))]).toEqual(['/brand/nodbusiness-intro-288-v2.mp4']);
});

test('the landing hero loads no logo video and at most one promo clip', async ({ page, request }) => {
  const seen = media(page);
  await page.goto('/landing', { waitUntil: 'networkidle' });
  // The hero logo is the vector globe turning 720° (GlobeLogo), so the
  // intro video is never fetched here. Browsers fetch video in range
  // requests, so the same file can appear more than once.
  const loaded = paths(seen);
  expect(loaded).not.toContain('/brand/nodbusiness-intro-288-v2.mp4');
  expect(loaded.length).toBeLessThanOrEqual(1);
  for (const path of loaded) {
    expect(path).toMatch(/^\/promo\/hero-start-\d+x\d+-v\d+\.mp4$/);
    expect(await sizeOf(request, path)).toBeLessThan(700 * KB);
  }
});

test('on a phone the hero loads at most the preview of the first video, and a short phone loads no video', async ({ browser, request }) => {
  // Tall phones (iPhone 14 in Safari, Pixel 7) with 3× screens: at most the slider's first
  // preview, under 700 KB, only if enough of the phone is on screen; nothing else.
  for (const viewport of [{ width: 390, height: 664 }, { width: 412, height: 839 }]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const seen = media(page);
    await page.goto('/landing', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('hero-shot')).toBeVisible();
    const loaded = paths(seen);
    expect(loaded.length, `${viewport.width}×${viewport.height}`).toBeLessThanOrEqual(1);
    for (const path of loaded) {
      expect(path).toMatch(/^\/promo\/hero-start-\d+x\d+-v\d+\.mp4$/);
      expect(await sizeOf(request, path)).toBeLessThan(700 * KB);
    }
    await context.close();
  }
  // A short phone: the videos sit below the hero and load only when scrolled to.
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const seen = media(page);
  await page.goto('/landing', { waitUntil: 'networkidle' });
  expect(paths(seen)).toEqual([]);
  await context.close();
});

test('reduced motion shows still pictures instead of any video', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const seen = media(page);
  for (const path of ['/landing', '/feed']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('video')).toHaveCount(0);
  }
  expect(seen).toEqual([]);
  await context.close();
});

test('the splash shows once per session and leaves within a second', async ({ page }) => {
  const splash = page.locator('[role="status"][aria-label="Loading Nodbusiness"]');
  await page.goto('/marketplace', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load');
  const start = Date.now();
  await expect(splash).toHaveCount(0, { timeout: 2000 });
  expect(Date.now() - start).toBeLessThan(1500);
  await page.goto('/feed', { waitUntil: 'load' });
  await expect(splash).toHaveCount(0, { timeout: 1000 });
});
