import { test, expect, type Page } from '@playwright/test';

/**
 * axe (WCAG 2.2 AA) on the pages a signed-in seller uses, in light and dark.
 * CI only checked public pages, so re-audit F-060 (unnamed buttons and links,
 * an unlabelled field, low contrast, small targets on /analytics and /referral)
 * and an every-page "label in name" mismatch on the header logo went unseen.
 *
 * The two floating launchers ([data-floating-launcher]: page guide and AI
 * assistant) are left out until the AI assistant work resumes: their visible
 * text does not match their names (WCAG 2.5.3) and they animate without end
 * (re-audit F-061). Remove the exclusion when they are fixed.
 */
const AXE = require.resolve('axe-core/axe.min.js');
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? process.env.E2E_TEST_EMAIL ?? 'e2e-seller@example.test';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? process.env.E2E_TEST_PASSWORD ?? '';
const PAGES = ['/feed', '/analytics', '/referral', '/profile', '/orders', '/cart', '/messages', '/notifications', '/bookmarks', '/privacy-security', '/my-business'];

async function signIn(page: Page) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"], input[name="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
    page.locator('button[type="submit"]').first().click(),
  ]);
}

/** In-app navigation, so the session in memory is kept between pages. */
async function open(page: Page, path: string) {
  await page.evaluate((p) => (window as unknown as { next?: { router?: { push(p: string): void } } }).next?.router?.push(p), path);
  await page.waitForURL((u) => u.pathname === path, { timeout: 20_000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
}

for (const theme of ['light', 'dark'] as const) {
  test(`signed-in pages have no WCAG 2.2 AA violations (${theme})`, async ({ browser }) => {
    test.skip(!PASSWORD, 'E2E_ADMIN_PASSWORD (or E2E_TEST_PASSWORD) is not set');
    test.setTimeout(180_000);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript((t) => { try { localStorage.setItem('theme', t); } catch { /* private mode */ } }, theme);
    const page = await context.newPage();
    await signIn(page);
    const found: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      await page.addScriptTag({ path: AXE });
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
        const res = await axe.run({ exclude: [['[data-floating-launcher]']] }, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        });
        return res.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
      });
      for (const v of violations) found.push(`${path}: ${v}`);
    }
    await context.close();
    expect(found, found.join('\n')).toEqual([]);
  });
}
