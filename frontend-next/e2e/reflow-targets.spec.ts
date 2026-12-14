import { test, expect } from '@playwright/test';

/**
 * Small accessibility gaps from audit F-044:
 * - WCAG 1.4.10 Reflow: no sideways scrolling at 320 px wide (the guest header was 3 px too wide);
 * - WCAG 2.5.8 Target Size: the show-password button is at least 24 x 24 px;
 * - forced colours (Windows high contrast): the primary button keeps a visible border.
 */
for (const path of ['/feed', '/marketplace', '/businesses']) {
  test(`${path} does not scroll sideways at 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(path, { waitUntil: 'networkidle' });
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    await expect(page.getByRole('link', { name: 'Back to landing page' })).toBeVisible();
  });
}

for (const path of ['/login', '/register']) {
  test(`${path}: the show-password button is a usable target`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    const box = await page.getByRole('button', { name: 'Show password' }).first().boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(24);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(24);
  });
}

test('the Sign in button keeps a border in forced-colours mode', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/login', { waitUntil: 'load' });
  const width = await page.getByRole('button', { name: 'Sign in', exact: true })
    .evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
  expect(width).toBeGreaterThanOrEqual(1);
});

/**
 * WCAG 1.4.10 Reflow on someone else's profile: at 360 px the Message button
 * ran 56 px off the screen, cut off by the card (found while capturing the
 * promo videos, 14 Dec 2026). The buttons beside the photo now wrap.
 */
test("another person's profile keeps its buttons on a 320 px screen", async ({ browser }) => {
  const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
  // The seller (E2E_ADMIN_*) has a business, so its profile shows the Personal / Business
  // switch beside the Message button; the buyer (E2E_TEST_*) looks at it.
  const EMAIL = process.env.E2E_ADMIN_EMAIL ?? '';
  const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? '';
  const VIEWER = process.env.E2E_TEST_EMAIL ?? '';
  const VIEWER_PW = process.env.E2E_TEST_PASSWORD ?? '';
  test.skip(!EMAIL || !PASSWORD || !VIEWER || !VIEWER_PW, 'Needs the two seeded accounts (E2E_TEST_* and E2E_ADMIN_*)');
  const login = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  expect(login.ok).toBe(true);
  const { access_token: token } = await login.json() as { access_token: string };
  const me = await (await fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })).json() as { id?: string; user?: { id?: string } };
  const id = me.user?.id ?? me.id;
  expect(id).toBeTruthy();
  const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"], input[name="email"]').first().fill(VIEWER);
  await page.locator('input[type="password"]').first().fill(VIEWER_PW);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
    page.locator('button[type="submit"]').first().click(),
  ]);
  await page.evaluate((p) => (window as unknown as { next?: { router?: { push(p: string): void } } }).next?.router?.push(p), `/profile/${id}`);
  await page.waitForURL((u) => u.pathname === `/profile/${id}`, { timeout: 20_000 });
  const header = page.locator('[data-page-guide="profile-header"]');
  await expect(header).toBeVisible();
  const overflow = await header.evaluate((card) => {
    const right = card.getBoundingClientRect().right;
    return [...card.querySelectorAll('button, a')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && el.getBoundingClientRect().width > 0)
      .filter((el) => el.getBoundingClientRect().right > right + 1)
      .map((el) => (el.textContent || el.getAttribute('aria-label') || '').trim());
  });
  expect(overflow).toEqual([]);
  await context.close();
});
