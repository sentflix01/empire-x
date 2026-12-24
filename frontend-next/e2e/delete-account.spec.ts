import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type APIRequestContext } from '@playwright/test';

/**
 * Deleting an account, start to finish, on the real API and database
 * (DECISIONS 2026-12-23, part 4): the seller is warned about unused gift
 * cards, takes a copy of the data and deletes the account. The website, the
 * photo and the unsold product are gone, and the buyer keeps the order.
 * Each try makes its own seller (backend/db/seed-e2e-leaver.js).
 */
const PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const BUYER = process.env.E2E_TEST_EMAIL ?? 'e2e-buyer@example.test';
const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
const AXE = require.resolve('axe-core/axe.min.js');
const PHOTO = path.resolve(__dirname, '../public/apple-touch-icon.png');

interface Leaver { email: string; businessId: string; businessName: string; slug: string; unsoldId: string; soldId: string; orderId: string }

function newSeller(): Leaver {
  const script = path.resolve(__dirname, '../../backend/db/seed-e2e-leaver.js');
  const out = execFileSync(process.execPath, [script], { cwd: path.dirname(path.dirname(script)), encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop()!);
}

async function signIn(request: APIRequestContext, email: string) {
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password: PASSWORD } });
  return { ok: login.ok(), headers: { Authorization: `Bearer ${login.ok() ? (await login.json()).access_token : ''}` } };
}

test('a seller is warned, takes a copy and deletes the account; the shop goes and the buyer keeps the order', async ({ page, playwright }) => {
  const seller = newSeller();
  const guest = await playwright.request.newContext();
  const status = async (url: string) => (await guest.get(url)).status();
  const site = `${API}/api/showrooms/slug/${seller.slug}`;

  const { ok, headers } = await signIn(page.request, seller.email);
  expect(ok, 'the new seller signs in').toBe(true);
  const upload = await page.request.post(`${API}/api/upload`, {
    headers, multipart: { file: { name: 'cup.png', mimeType: 'image/png', buffer: fs.readFileSync(PHOTO) } },
  });
  expect(upload.ok(), await upload.text()).toBe(true);
  const { url } = await upload.json();
  const photo = new URL(url, API).toString();
  const saved = await page.request.put(`${API}/api/products/${seller.unsoldId}`, { headers, data: { images: [url] } });
  expect(saved.ok(), await saved.text()).toBe(true);
  expect([await status(site), await status(photo)], 'visitors see the shop before').toEqual([200, 200]);

  // The API login set the session cookie; the site itself sets this hint when someone signs in on its page.
  await page.context().addCookies([{ name: 'nb_auth', value: '1', url: process.env.E2E_FRONTEND_URL ?? 'http://localhost:3002' }]);
  await page.goto('/privacy');
  await page.getByRole('button', { name: /^Delete Account/ }).click({ timeout: 30_000 });
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await expect(dialog.getByText('Customers still have unused gift cards')).toBeVisible();
  await expect(dialog.getByText(/Cards and packages: 1\. Money left on them: 350 ETB\./)).toBeVisible();
  await expect(dialog.getByText(/Websites: 1\. Products and services: 2\./)).toBeVisible();

  await page.addScriptTag({ path: AXE });
  const findings = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (el: Element | null, o: object) => Promise<{ violations: Array<{ id: string; nodes: Array<{ html: string }> }> }> } }).axe;
    const { violations } = await axe.run(document.querySelector('[role=dialog]'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
    return violations.map((v) => `${v.id}: ${v.nodes[0].html}`);
  });
  expect(findings).toEqual([]);

  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Download my data' }).click()]);
  const copy = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
  expect(copy.showrooms[0].slug).toBe(seller.slug);
  expect(copy.products).toHaveLength(2);
  expect(copy.gift_codes[0]).not.toHaveProperty('code_hash');

  const remove = dialog.getByRole('button', { name: 'Delete my account' });
  await expect(remove).toBeDisabled();
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
  await dialog.getByLabel('Password').fill('not-the-password');
  await remove.click();
  await expect(dialog.getByRole('alert')).toHaveText('Incorrect password');
  await dialog.getByLabel('Password').fill(PASSWORD);
  await remove.click();
  await page.waitForURL((u) => !u.pathname.startsWith('/privacy'), { timeout: 30_000 });

  expect([await status(site), await status(`${API}/api/products/${seller.unsoldId}`), await status(photo)], 'gone for visitors').toEqual([404, 404, 404]);
  expect((await signIn(guest, seller.email)).ok, 'the account cannot sign in').toBe(false);

  const buyer = await signIn(guest, BUYER);
  // The list the buyer's Orders page shows.
  const { orders } = await (await guest.get(`${API}/api/orders`, { headers: buyer.headers })).json();
  expect(orders.find((o: { id: string }) => o.id === seller.orderId), 'the buyer keeps the order')
    .toMatchObject({ product_title: 'E2E sold cup', business_name: seller.businessName });
  await guest.dispose();
});
