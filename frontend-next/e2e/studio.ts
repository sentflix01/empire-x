import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Shared steps for the Studio browser tests (studio-preview-editing.spec.ts,
 * studio-typing-speed.spec.ts; DECISIONS 2026-12-20, Step 7). Signs in with the
 * seeded E2E account (backend `npm run seed:e2e`). Nothing is published: the
 * draft stays in the browser context's storage.
 */
export const STUDIO_EMAIL = process.env.E2E_TEST_EMAIL ?? 'e2e-buyer@example.test';
export const STUDIO_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';

/** Closes the page guide if it opened over the page. */
export async function closeGuide(page: Page) {
  for (let i = 0; i < 3 && await page.locator('[aria-label="Page guide"].fixed').count(); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
}

/**
 * Signs in and opens Studio on the first Business & Commerce template, or on
 * the named template of another category (Step 10: "Vehicle Import" in
 * Transport & Logistics has a car with its facts in one line).
 * The Starter page has basic sections only; `sample: 'Premium'` opens the page with
 * the sections a paid plan adds (DECISIONS 2026-12-23).
 * The form is shown, as most tests compare the page with it; `form: 'default'`
 * leaves Studio's own start, the form hidden (Step 13).
 */
export async function openStudio(page: Page, { category = 'Business & Commerce', template, sample = 'Starter', form = 'shown' }: { category?: string; template?: string; sample?: 'Starter' | 'Premium'; form?: 'shown' | 'default' } = {}) {
  if (form === 'shown') {
    await page.addInitScript(() => { try { if (localStorage.getItem('nb_studio_form_hidden') === null) localStorage.setItem('nb_studio_form_hidden', '0'); } catch { /* not this page */ } });
  }
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(STUDIO_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(STUDIO_PASSWORD);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
    page.getByRole('button', { name: 'Sign in', exact: true }).click(),
  ]);
  await page.goto(`/showroom/create?step=2&category=${encodeURIComponent(category).replace(/%20/g, '+')}`);
  const tiles = page.getByTestId('template-tile');
  const tile = (template ? tiles.filter({ hasText: template }) : tiles).first();
  await expect(tile).toBeVisible({ timeout: 30_000 });
  await closeGuide(page);
  // The card is display-only; the name row under it is the button that picks the template.
  await tile.locator('button[aria-pressed]').last().click();
  await page.getByRole('button', { name: `Customize ${sample}` }).click();
  await expect(page.locator('[data-preview-section=hero] [data-inline-field=title]')).toBeVisible({ timeout: 30_000 });
  await closeGuide(page);
}

/**
 * Waits until nothing around `target` is still animating. A panel fades in when
 * it opens; measured half-way, its words read as low contrast to axe.
 */
export async function settled(target: Locator): Promise<void> {
  await expect.poll(() => target.evaluate((el) => document.getAnimations().filter((a) => {
    const on = (a.effect as KeyframeEffect | null)?.target;
    return a.playState === 'running' && !!on && on.contains(el);
  }).length)).toBe(0);
}
