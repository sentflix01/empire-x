import { test, expect } from '@playwright/test';

const AXE = require.resolve('axe-core/axe.min.js');

/**
 * The feed banner slider and the guest language button (owner, 27 Dec 2026; DECISIONS 2026-12-27
 * "The feed banner becomes a video slider the admin manages" and "A language button for guests"),
 * in a real browser against the local stack:
 * - the banner shows a title pill (no "Join free"), arrows, a dot per slide and a pause;
 * - the arrows move it, and the title pill opens the player window, with nothing floating over it;
 * - the guest top bar has a language button where the guest icon was;
 * - axe finds no WCAG 2.2 AA problems in the banner, including target size.
 */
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
    const dots = page.getByTestId('banner-position').getByRole('button', { name: /^Video \d+:/ });
    expect(await dots.count()).toBeGreaterThan(1);
    await expect(page.locator('[data-floating-launcher]').first()).toBeVisible();
    await page.getByRole('button', { name: `Play: ${first}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // The floating Page guide and AI buttons hide while the player is open (they covered its full-screen button).
    for (const launcher of await page.locator('[data-floating-launcher]').all()) await expect(launcher).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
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
