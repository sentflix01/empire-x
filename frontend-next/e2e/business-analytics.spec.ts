import { test, expect, type Page } from '@playwright/test';

/**
 * Business Analytics with the API answered in the browser:
 * - the totals come from /api/orders/sales-summary, which counts every order
 *   (the page once added up only the newest 100), and currencies stay apart;
 * - products show Saves (bookmarks), not likes;
 * - figures that cannot load show an error and Retry, never zeros;
 * - choosing a business stays on /analytics (it once went to a missing page).
 */
const SELLER = '00000000-0000-4000-8000-0000000000a1';
const BIZ = '00000000-0000-4000-8000-0000000000b1';
const PRODUCT = '00000000-0000-4000-8000-0000000000c1';
const today = new Date().toISOString();
const SUMMARY = {
  generated_at: today, full: true, total_orders: 240, revenue: [{ currency: 'ETB', amount: 350 }, { currency: 'USD', amount: 40 }],
  by_status: [{ status: 'paid', count: 200 }, { status: 'payment_reported', count: 40 }],
  last_7_days: [6, 5, 4, 3, 2, 1, 0].map((back) => ({ date: new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10), orders: 1, saves: 0, revenue: [{ currency: 'ETB', amount: 50 }] })),
  product_count: 130, product_views: 10, product_saves: 3, paid_product_orders: 2,
  products: [{ id: PRODUCT, title: 'Coffee', price: '100.00', currency: 'ETB', stock: 4, status: 'active', view_count: 10, saves: 3, orders: 4 }],
  by_business: [{ business_id: BIZ, products: 130, views: 10 }],
  recent_orders: [{ id: 'o1', product_title: 'Double room', buyer_name: 'Test Buyer', quantity: 1, total_price: '2500.00', currency: 'ETB', status: 'paid', created_at: today }],
};

async function mockApi(page: Page) {
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/**', (r) => r.fulfill(json([])));
  await page.route('**/api/auth/refresh', (r) => r.fulfill(json({ access_token: 'e2e-token' })));
  await page.route('**/api/auth/me', (r) => r.fulfill(json({ id: SELLER, full_name: 'Test Seller', role: 'user', onboarding_completed: true })));
  await page.route('**/api/profiles?*', (r) => r.fulfill(json([{ id: 'prof', user_id: SELLER, display_name: 'Test Seller', profile_type: 'business' }])));
  await page.route('**/api/businesses?*', (r) => r.fulfill(json([{ id: BIZ, owner_id: SELLER, business_name: 'Coffee Corner', business_category: 'food' }])));
  await page.route('**/api/orders/sales-summary*', (r) => r.fulfill(json(SUMMARY)));
}

test('Business Analytics adds revenue as numbers, shows saves, and switches business in place', async ({ page, context, baseURL }) => {
  const host = new URL(baseURL ?? 'http://localhost:3002').hostname;
  await context.addCookies([{ name: 'nb_auth', value: '1', domain: host, path: '/' }]);
  await mockApi(page);

  await page.goto('/analytics');
  await expect(page.getByText('350 ETB + 40 USD')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Paid orders only')).toBeVisible();
  // Each stat card has its own label (two once both said "Overview").
  await expect(page.getByText('Product views', { exact: true })).toBeVisible();
  await expect(page.getByText('Engagement', { exact: true })).toBeVisible();
  await expect(page.getByText('240', { exact: true })).toBeVisible();
  await expect(page.getByText('Double room')).toBeVisible();
  const savesStat = page.getByText('Product Saves').locator('..');
  await expect(savesStat).toContainText('3');
  await expect(page.getByText('Product Likes')).toHaveCount(0);

  await page.getByRole('button', { name: /All Businesses/ }).first().click();
  await page.getByRole('button', { name: /Coffee Corner/ }).click();
  await expect(page).toHaveURL(new RegExp(`/analytics\\?business=${BIZ}$`));
  await expect(page.getByRole('heading', { name: /not found|404/i })).toHaveCount(0);
});

test('Business Analytics says when the figures cannot load, and Retry loads them', async ({ page, context, baseURL }) => {
  const host = new URL(baseURL ?? 'http://localhost:3002').hostname;
  await context.addCookies([{ name: 'nb_auth', value: '1', domain: host, path: '/' }]);
  await mockApi(page);
  let broken = true;
  await page.route('**/api/orders/sales-summary*', (r) => (broken
    ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Failed to load the sales summary"}' })
    : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SUMMARY) })));

  await page.goto('/analytics');
  await expect(page.getByText('Your sales figures could not be loaded.', { exact: false })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('0 ETB')).toHaveCount(0);
  broken = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('350 ETB + 40 USD')).toBeVisible({ timeout: 20_000 });
});
