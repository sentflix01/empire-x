import { test, expect } from '@playwright/test';
import { allowApiMocks } from './apiMocks';

/**
 * Skip link and page landmarks (audit F-042, WCAG 2.4.1 Bypass Blocks,
 * 1.3.1 Info and Relationships): every page has one <main id="main-content">
 * that the skip link moves focus to, and at least one <h1>.
 * Pages that need no seeded data, plus the seeded E2E showroom when present.
 */
const PAGES = ['/landing', '/login', '/register', '/forgot-password', '/service-agreement', '/marketplace', '/feed', '/businesses', '/offline', '/no-such-page'];

for (const path of PAGES) {
  test(`${path} has a skip-link target, one main landmark and a heading`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    await expect(page.locator('main#main-content')).toHaveCount(1);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('h1').first()).toBeAttached();

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main-content')).toBeFocused();
  });
}

test('a public showroom without a hero still has an h1', async ({ page }) => {
  // A published site whose sections have no hero, served by a faked API. This
  // used to open e2e-coffee-house, which only the messaging seed creates: in
  // the journeys job it was missing and the check ran on the not-found page.
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await allowApiMocks(page.context());
  await page.route('**/api/**', (r) => r.fulfill(json([])));
  await page.route('**/api/products*', (r) => r.fulfill(json({ items: [], products: [], next_cursor: null })));
  await page.route('**/api/showrooms/slug/e2e-no-hero', (r) => r.fulfill(json({
    id: '00000000-0000-4000-8000-0000000000e2', owner_id: '00000000-0000-4000-8000-0000000000e1',
    title: 'No Hero Bakery', description: 'Fresh bread daily', slug: 'e2e-no-hero', category: 'food',
    sections: JSON.stringify([{ type: 'about', title: 'About us', content: 'We bake every morning.' }]),
    status: 'published', theme_color: null, logo_url: null, view_count: 0,
  })));
  await page.goto('/showroom/e2e-no-hero', { waitUntil: 'load' });
  await expect(page.getByText('We bake every morning.').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('main#main-content')).toHaveCount(1);
  await expect(page.locator('h1').first()).toBeAttached();
});
