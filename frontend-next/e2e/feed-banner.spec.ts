import { test, expect, type Page } from '@playwright/test';

const AXE = require.resolve('axe-core/axe.min.js');

/**
 * The feed banner slider and the guest language button (owner, 27 Dec 2026; DECISIONS 2026-12-27
 * "The feed banner becomes a video slider the admin manages" and "A language button for guests"),
 * in a real browser against the local stack:
 * - the banner shows a title pill (no "Join free"), arrows, a dot per slide (or a counter) and a pause;
 * - the arrows move it, and the title pill opens the player window, with nothing floating over it;
 * - the guest top bar has a language button where the guest icon was;
 * - the title never covers the clip or a YouTube player, and every slide has the same height;
 * - Get Started is for guests and people without a business;
 * - axe finds no WCAG 2.2 AA problems in the banner, including target size.
 */
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.E2E_TEST_EMAIL ?? 'e2e-seller@example.test';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? process.env.E2E_TEST_PASSWORD ?? '';

/** One YouTube slide after two of our own, whatever the local database holds. */
async function withYoutubeSlide(page: Page) {
  await page.route(/youtube|ytimg/, (route) => route.abort());
  const file = (n: string, name: string) => ({
    id: n, kind: 'file', title: { en: name, am: '' }, thumbnail: '/promo/banner-track-960x360-v1-poster.webp', clip: '/promo/banner-track-960x360-v1.mp4',
  });
  const slides = [file('a', 'Track an order'), file('b', 'More kinds of business'), {
    id: 'c', kind: 'youtube', title: { en: 'How to open your shop online and sell on the same day', am: '' },
    thumbnail: '/promo/banner-track-960x360-v1-poster.webp', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  }];
  await page.route('**/api/banner-slides', (route) => route.fulfill({ json: { slides } }));
}

/** On every slide: the title is whole and above the clip (8:3, in the middle of the frame), or outside the
 *  frame on YouTube; the buttons stay in the banner, in one row; and the banner keeps one height. */
async function expectLayout(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  const banner = page.getByTestId('feed-banner');
  const slide = banner.getByRole('group', { name: /^Slide \d+ of \d+/ });
  const total = Number(/of (\d+)/.exec((await slide.getAttribute('aria-label')) ?? '')?.[1]);
  expect(total).toBeGreaterThan(1);
  const heights = new Set<number>();
  for (let i = 0; i < total; i++) {
    const before = (await slide.getAttribute('aria-label')) ?? '';
    await page.getByRole('button', { name: 'Next video' }).click();
    await expect(slide).not.toHaveAttribute('aria-label', before);
    const m = await banner.evaluate((el) => {
      const box = (id: string) => el.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
      const text = el.querySelector('[data-testid="banner-title"]')!;
      const pill = text.closest('button')!.getBoundingClientRect();
      const frame = box('banner-frame')!;
      const over = Boolean(el.querySelector('[data-testid="banner-title-over"]'));
      const row = el.querySelector('[data-testid="banner-controls"]')!;
      const link = row.querySelector('a')?.getBoundingClientRect();
      const position = box('banner-position')!;
      return {
        title: text.textContent,
        height: Math.round(el.getBoundingClientRect().height),
        covers: over ? pill.bottom - (frame.top + frame.height / 2 - (frame.width * 3) / 16) : frame.bottom - pill.top,
        cut: text.scrollWidth > text.clientWidth || text.scrollHeight > text.clientHeight + 1,
        wide: row.scrollWidth > row.clientWidth,
        apart: link ? Math.abs((link.top + link.bottom - position.top - position.bottom) / 2) : 0,
      };
    });
    heights.add(m.height);
    expect(m.covers, `"${m.title}" at ${width}px covers the video`).toBeLessThanOrEqual(0);
    expect(m.cut, `"${m.title}" at ${width}px is cut off`).toBe(false);
    expect(m.wide, `the buttons at ${width}px are wider than the banner`).toBe(false);
    expect(m.apart, `Get Started and the arrows at ${width}px are not in one row`).toBeLessThan(2);
  }
  expect([...heights], `banner heights at ${width}px`).toHaveLength(1);
}

test.describe('feed banner', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/feed', { waitUntil: 'networkidle' });
  });

  test('slides with the arrows and plays from the title pill', async ({ page }) => {
    const banner = page.getByTestId('feed-banner');
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('link', { name: /Join free/i })).toHaveCount(0);
    const title = page.getByTestId('banner-title');
    const first = await title.textContent();
    await page.getByRole('button', { name: 'Next video' }).click();
    await expect(title).not.toHaveText(first ?? '');
    await page.getByRole('button', { name: 'Previous video' }).click();
    await expect(title).toHaveText(first ?? '');
    const row = page.getByTestId('banner-position');
    // The arrows stopped the sliding, so the button offers to start it; a second press stops only the slides.
    const clipPaused = () => page.getByTestId('banner-clip').evaluate((v: HTMLVideoElement) => v.paused);
    await row.getByRole('button', { name: 'Play the slides' }).click();
    await row.getByRole('button', { name: 'Pause the slides' }).click();
    await expect(row.getByRole('button', { name: 'Play the slides' })).toBeVisible();
    await expect.poll(clipPaused).toBe(false);
    // One click on the video stops it, another plays it.
    await page.getByRole('button', { name: `Pause the video: ${first}` }).click();
    await expect.poll(clipPaused).toBe(true);
    await page.getByRole('button', { name: `Play the video: ${first}` }).press('Enter');
    await expect.poll(clipPaused).toBe(false);
    expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(page.locator('[data-floating-launcher]').first()).toBeVisible();
    await page.getByRole('button', { name: `Play: ${first}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // The floating Page guide and AI buttons hide while the player is open (they covered its full-screen button).
    for (const launcher of await page.locator('[data-floating-launcher]').all()) await expect(launcher).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps every slide whole and at one height, with Get Started for guests', async ({ page }) => {
    const link = page.getByTestId('feed-banner').getByRole('link', { name: 'Get Started' });
    await expect(link).toHaveAttribute('href', '/register');
    for (const width of [320, 390, 1280]) await expectLayout(page, width);
    await withYoutubeSlide(page);
    await page.reload({ waitUntil: 'networkidle' });
    for (const width of [320, 390, 768, 1280]) await expectLayout(page, width);
  });

  test('has no Get Started for someone with a business', async ({ page }) => {
    test.skip(!PASSWORD, 'E2E_ADMIN_PASSWORD (or E2E_TEST_PASSWORD) is not set');
    let hasBusiness = true;
    await page.route('**/api/auth/me', async (route) => {
      const response = await route.fetch();
      const json = await response.json().catch(() => null);
      if (!json) { await route.fulfill({ response }); return; }
      if (json.user) json.user.has_business = hasBusiness; else json.has_business = hasBusiness;
      await route.fulfill({ response, json });
    });
    const signIn = async () => {
      await page.goto('/login', { waitUntil: 'networkidle' });
      await page.locator('input[type="email"], input[name="email"]').first().fill(EMAIL);
      await page.locator('input[type="password"]').first().fill(PASSWORD);
      await Promise.all([
        page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
        page.locator('button[type="submit"]').first().click(),
      ]);
      // In-app navigation, so the session in memory is kept.
      await page.evaluate(() => (window as unknown as { next?: { router?: { push(p: string): void } } }).next?.router?.push('/feed'));
      await expect(page.getByTestId('banner-position')).toBeVisible();
    };
    const link = page.getByTestId('feed-banner').getByRole('link', { name: 'Get Started' });
    await signIn();
    await expect(page.getByTestId('feed-create-post').or(page.locator('[data-page-guide="feed-create-post"]')).first()).toBeVisible();
    await expect(link).toHaveCount(0);
    for (const width of [320, 390]) await expectLayout(page, width);
    hasBusiness = false;
    await page.reload({ waitUntil: 'networkidle' });
    await expect(link).toHaveAttribute('href', '/showroom/create');
  });

  test('gives guests a language button in the top bar', async ({ page }) => {
    const button = page.getByTestId('guest-language-toggle');
    await expect(button).toBeVisible();
    await expect(button).toHaveAccessibleName(/Change language/);
  });

  test('has no WCAG 2.2 AA problems', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: unknown[] }> }> } }).axe;
      const res = await axe.run({ include: [['[data-testid="feed-banner"]'], ['[data-testid="guest-language-toggle"]']] }, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return res.violations.map((v) => `${v.id}: ${v.nodes.length}`);
    });
    expect(violations).toEqual([]);
  });
});
