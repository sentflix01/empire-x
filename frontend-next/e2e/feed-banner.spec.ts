import { test, expect, type Page } from '@playwright/test';

const AXE = require.resolve('axe-core/axe.min.js');

/**
 * The feed banner slider and the guest language button (owner, 27 Dec 2026; DECISIONS 2026-12-27
 * "The feed banner becomes a video slider the admin manages" and "A language button for guests"),
 * in a real browser against the local stack:
 * - the banner shows a title pill (no "Join free"), arrows, a dot per slide (or a counter) and a pause;
 * - the arrows move it, and the title pill opens the player window, with nothing floating over it;
 * - the guest top bar has a language button where the guest icon was;
 * - on narrow phones nothing covers the phone in the clips, on any slide, for guests and signed-in people;
 * - axe finds no WCAG 2.2 AA problems in the banner, including target size.
 */
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.E2E_TEST_EMAIL ?? 'e2e-seller@example.test';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? process.env.E2E_TEST_PASSWORD ?? '';

/** On every slide the title, pause and Get Started end before the phone, which starts 264/360 of the banner's height
 *  from its right edge (scripts/promo/banner-clips.sh), and the title is not cut off. */
async function expectPhoneClear(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  // Phones show "3 / 9" instead of dots for more than six slides, so the arrow visits every slide.
  const slide = page.getByTestId('feed-banner').getByRole('group', { name: /^Slide \d+ of \d+/ });
  const total = Number(/of (\d+)/.exec((await slide.getAttribute('aria-label')) ?? '')?.[1]);
  expect(total).toBeGreaterThan(1);
  for (let i = 0; i < total; i++) {
    const before = (await slide.getAttribute('aria-label')) ?? '';
    await page.getByRole('button', { name: 'Next video' }).click();
    await expect(slide).not.toHaveAttribute('aria-label', before);
    const { title, over, cut } = await page.getByTestId('banner-title').evaluate((el) => {
      const row = el.closest('button')!.parentElement!.parentElement!;
      const banner = row.parentElement!.getBoundingClientRect();
      const right = Math.max(...[...row.children].map((c) => c.getBoundingClientRect().right));
      return {
        title: el.textContent,
        over: right - (banner.right - (264 / 360) * banner.height),
        cut: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1,
      };
    });
    expect(over, `"${title}" at ${width}px reaches over the phone`).toBeLessThanOrEqual(0);
    expect(cut, `"${title}" at ${width}px is cut off`).toBe(false);
  }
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

  test('keeps the phone in the clips clear on narrow phones', async ({ page }) => {
    for (const width of [320, 375]) await expectPhoneClear(page, width);
  });

  test('keeps the phone clear beside Get Started when signed in', async ({ page }) => {
    test.skip(!PASSWORD, 'E2E_ADMIN_PASSWORD (or E2E_TEST_PASSWORD) is not set');
    await page.goto('/login', { waitUntil: 'networkidle' });
    await page.locator('input[type="email"], input[name="email"]').first().fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await Promise.all([
      page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
      page.locator('button[type="submit"]').first().click(),
    ]);
    // In-app navigation, so the session in memory is kept.
    await page.evaluate(() => (window as unknown as { next?: { router?: { push(p: string): void } } }).next?.router?.push('/feed'));
    await expect(page.getByTestId('feed-banner').getByRole('link', { name: 'Get Started' })).toBeVisible();
    for (const width of [320, 375]) await expectPhoneClear(page, width);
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
