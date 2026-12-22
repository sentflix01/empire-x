import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { closeGuide } from './studio';

/**
 * Website history in Studio (Step 14, DECISIONS 2026-12-22), on the real API and
 * database: a published website is updated, an earlier version is previewed,
 * restored and put live again, and one is deleted. Uses the seeded seller, whose
 * "E2E Seller Shop" has an active plan (backend `npm run seed:e2e`). Each test
 * makes its own website and deletes it afterwards, history included.
 *
 * CI runs these in Chromium and in Safari's engine (projects studio-webkit and
 * studio-iphone). Tag a phone-size test @phone.
 */
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'e2e-seller@example.test';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? '';
const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
const AXE = require.resolve('axe-core/axe.min.js');

type Site = { id: string; headers: Record<string, string> };

const sections = (words: string) => JSON.stringify([
  { type: 'hero', title: 'E2E History Shop', subtitle: words, cta: 'Contact us', heroBg: '#1d4ed8', heroBg2: '#1e3a8a' },
  { type: 'about', aboutTitle: 'About us', aboutDesc: 'A small shop in Bole, open since 2015.' },
]);

/** Signs this browser in through the API, then publishes a website and updates it twice: two kept versions. */
async function publishedSite(request: APIRequestContext): Promise<Site> {
  const login = await request.post(`${API}/api/auth/login`, { data: { email: EMAIL, password: PASSWORD } });
  expect(login.ok(), 'the seeded seller signs in').toBe(true);
  const { access_token: token } = await login.json();
  const headers = { Authorization: `Bearer ${token}` };
  const user = await (await request.get(`${API}/api/auth/me`, { headers })).json();
  const businesses = await (await request.get(`${API}/api/businesses?owner_id=${user.id}`, { headers })).json();
  const business = businesses.find((b: { business_name: string }) => b.business_name === 'E2E Seller Shop');
  expect(business, 'the seller has the seeded business').toBeTruthy();
  const body = (words: string) => ({ title: 'E2E History Shop', category: 'Business & Commerce', business_id: business.id, status: 'published', sections: sections(words) });
  // "Before you publish": confirm what this website touches, as the owner does in Studio.
  const check = await (await request.post(`${API}/api/businesses/${business.id}/publish-check`, { headers, data: { sections: sections('First words') } })).json();
  if (check.missing.length) await request.post(`${API}/api/businesses/${business.id}/acknowledgements`, { headers, data: { topics: check.missing } });
  const created = await request.post(`${API}/api/showrooms`, { headers, data: body('First words') });
  expect(created.status(), await created.text()).toBe(201);
  const { id } = await created.json();
  for (const words of ['Second words', 'Third words']) {
    const updated = await request.put(`${API}/api/showrooms/${id}`, { headers, data: body(words) });
    expect(updated.ok(), await updated.text()).toBe(true);
  }
  return { id, headers };
}

const liveWords = async (request: APIRequestContext, site: Site) => {
  const data = await (await request.get(`${API}/api/showrooms/${site.id}`, { headers: site.headers })).json();
  return JSON.parse(data.sections)[0].subtitle as string;
};
const keptCount = async (request: APIRequestContext, site: Site) =>
  (await (await request.get(`${API}/api/showrooms/${site.id}/versions`, { headers: site.headers })).json()).versions.length as number;

const subtitle = (page: Page) => page.locator('[data-preview-section=hero] [data-inline-field=subtitle]');
const history = (page: Page) => page.getByTestId('website-history');
const rows = (page: Page) => history(page).getByRole('button', { name: /^Live until/ });
const more = (page: Page) => page.getByRole('button', { name: 'More options' });

async function openEditor(page: Page, site: Site) {
  // The API login set the session cookie; the site itself sets this hint when someone signs in on its page.
  await page.context().addCookies([{ name: 'nb_auth', value: '1', url: process.env.E2E_FRONTEND_URL ?? 'http://localhost:3002' }]);
  await page.goto(`/showroom/create?edit=${site.id}`);
  await expect(subtitle(page)).toHaveText('Third words', { timeout: 30_000 });
  await closeGuide(page);
}

async function axeFindings(page: Page, target: string) {
  // The window fades in: measured halfway, all its text is pale. Endless animations (a spinner) don't count.
  // Safari's engine can report no running animation while the window is still pale, so one quiet look is not
  // enough: it must be fully visible and still for longer than its 200 ms fade.
  await page.waitForFunction((ctx) => {
    const el = document.querySelector(ctx);
    const moving = !el || getComputedStyle(el).opacity !== '1' || el.getAnimations({ subtree: true })
      .some((x) => x.playState === 'running' && x.effect?.getComputedTiming().endTime !== Infinity);
    const w = window as unknown as { stillSince?: number };
    if (moving) { w.stillSince = undefined; return false; }
    w.stillSince ??= performance.now();
    return performance.now() - w.stillSince > 400;
  }, target, { polling: 'raf', timeout: 10_000 });
  await page.evaluate(() => { delete (window as unknown as { stillSince?: number }).stillSince; });
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async (ctx) => {
    const axe = (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
    const res = await axe.run(ctx, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
    return res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  }, target);
}

let site: Site | null = null;
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  site = await publishedSite(page.request);
});
test.afterEach(async ({ page }) => {
  if (site) await page.request.delete(`${API}/api/showrooms/${site.id}`, { headers: site.headers });
  site = null;
});

test.describe('Studio: website history', () => {
  test.skip(!PASSWORD, 'E2E_ADMIN_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });

  test('an earlier version is previewed and restored; only Update puts it live, and Undo brings the owner\'s words back', async ({ page }) => {
    await openEditor(page, site!);
    await more(page).click();
    await page.getByRole('button', { name: 'Website history' }).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(history(page).getByText('Second words')).toBeVisible(); // the newest, shown at once
    await rows(page).nth(1).click();
    await expect(history(page).getByText('First words')).toBeVisible();

    const restore = history(page).getByRole('button', { name: 'Restore this version' });
    await restore.click();
    await expect(history(page)).toHaveCount(0);
    await expect(subtitle(page)).toHaveText('First words');
    await expect(page.getByTestId('studio-device-changes')).toContainText('Not live yet');
    expect(await liveWords(page.request, site!)).toBe('Third words');

    await page.getByRole('button', { name: /^Undo/ }).first().click();
    await expect(subtitle(page)).toHaveText('Third words');
    await page.getByRole('button', { name: /^Redo/ }).first().click();
    await expect(subtitle(page)).toHaveText('First words');

    await page.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/showrooms/${site!.id}`), { timeout: 30_000 });
    expect(await liveWords(page.request, site!)).toBe('First words');
    expect(await keptCount(page.request, site!)).toBe(3); // the version it replaced is kept too
  });

  test('with the keyboard alone: open, delete one version, and close; the focus is never lost', async ({ page }) => {
    await openEditor(page, site!);
    await more(page).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Website history' }).focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(2);
    await expect.poll(() => history(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await expect(history(page).getByText('Second words')).toBeVisible();
    expect(await axeFindings(page, '[data-testid=website-history]')).toEqual([]);

    const bin = history(page).getByRole('button', { name: /^Delete the version/ }).first();
    await bin.focus();
    await page.keyboard.press('Enter');
    const question = page.getByRole('alertdialog', { name: 'Delete this version?' });
    await expect(question).toBeVisible();
    // Esc answers the question only: the history stays and the focus goes back to the bin.
    await page.keyboard.press('Escape');
    await expect(question).toHaveCount(0);
    await expect(bin).toBeFocused();
    expect(await keptCount(page.request, site!)).toBe(2);

    // The same for an Esc so quick that the question is not listening yet.
    await page.evaluate(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('[role=alertdialog]')) return;
        observer.disconnect();
        document.body.dataset.quickEsc = 'sent';
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.keyboard.press('Enter');
    await expect(page.locator('body[data-quick-esc=sent]')).toHaveCount(1);
    await expect(question).toHaveCount(0);
    await expect(bin).toBeFocused();

    await page.keyboard.press('Enter');
    await question.getByRole('button', { name: 'Delete version' }).focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(1);
    await expect(history(page).getByRole('heading', { name: 'Website history' })).toBeFocused();
    await expect(history(page).getByText('First words')).toBeVisible();
    expect(await keptCount(page.request, site!)).toBe(1);
    expect(await liveWords(page.request, site!)).toBe('Third words');

    await page.keyboard.press('Escape');
    await expect(history(page)).toHaveCount(0);
    await expect(more(page)).toBeFocused();
  });
});

test.describe('Studio: website history, on a phone', { tag: '@phone' }, () => {
  test.skip(!PASSWORD, 'E2E_ADMIN_PASSWORD is not set');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the list and the preview take turns, everything fits, and Restore shows the page', async ({ page }) => {
    await openEditor(page, site!);
    await more(page).tap();
    await page.getByRole('button', { name: 'Website history' }).tap();
    await expect(rows(page)).toHaveCount(2);
    const restore = history(page).getByRole('button', { name: 'Restore this version' });
    await expect(restore).toHaveCount(0);
    await rows(page).nth(1).tap();
    await expect(history(page).getByText('First words')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await expect(restore).toBeInViewport({ ratio: 1 });
    expect(await history(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await axeFindings(page, '[data-testid=website-history]')).toEqual([]);

    await history(page).getByRole('button', { name: 'Back to Website history' }).tap();
    await expect(rows(page)).toHaveCount(2);
    await rows(page).nth(1).tap();
    await expect(restore).toBeEnabled();
    await restore.tap();
    await expect(history(page)).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /Preview/ })).toHaveAttribute('aria-selected', 'true');
    await expect(subtitle(page)).toHaveText('First words');
    expect(await liveWords(page.request, site!)).toBe('Third words');
  });
});
