import { test, expect } from '@playwright/test';

/**
 * QA D-06: a product or business site that doesn't exist answers a real HTTP
 * 404 (Google Search Central, RFC 9110), decided in proxy.ts from the real
 * API. No API faking here: this is the behaviour guests and crawlers get.
 */
const MISSING_PRODUCT = '00000000-0000-4000-8000-000000000404';

test('a missing business site answers 404 with the not-found page', async ({ page }) => {
  const res = await page.goto('/showroom/no-such-site-qa-404');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: '404' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
});

test('a missing product answers 404, and so does a product URL without a valid id', async ({ page }) => {
  expect((await page.goto(`/products/${MISSING_PRODUCT}`))?.status()).toBe(404);
  expect((await page.goto('/products/not-a-product'))?.status()).toBe(404);
});

test('pages of their own beside the dynamic routes are unaffected', async ({ page }) => {
  // Guests are sent to sign in (proxy), not given a 404.
  const res = await page.goto('/showroom/templates');
  expect(res?.status()).toBe(200);
  await expect(page).toHaveURL(/\/login/);
});
