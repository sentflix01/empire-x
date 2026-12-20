import { test, expect, type Page } from '@playwright/test';

/**
 * Editing on Studio's Live preview (Steps 1–6, DECISIONS 2026-12-17 to
 * 2026-12-19), in a real browser against the real API (Step 7 part 2,
 * DECISIONS 2026-12-20). Unit tests run in jsdom, which has no layout: these
 * check what only a browser shows — the words found on the page, the boxes
 * placed over them, focus coming back, and axe on the chosen section.
 *
 * Signs in with the seeded E2E account (backend `npm run seed:e2e`) and starts
 * from the first Business & Commerce template. Nothing is published: the draft
 * stays in this browser context's storage.
 */
const EMAIL = process.env.E2E_TEST_EMAIL ?? 'e2e-buyer@example.test';
const PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const AXE = require.resolve('axe-core/axe.min.js');

async function closeGuide(page: Page) {
  for (let i = 0; i < 3 && await page.locator('[aria-label="Page guide"].fixed').count(); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
}

/** Signs in and opens Studio on the first Business & Commerce template. */
async function openStudio(page: Page) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 }),
    page.getByRole('button', { name: 'Sign in', exact: true }).click(),
  ]);
  await page.goto('/showroom/create?step=2&category=Business+%26+Commerce');
  const tile = page.getByTestId('template-tile').first();
  await expect(tile).toBeVisible({ timeout: 30_000 });
  await closeGuide(page);
  // The card is display-only; the name row under it is the button that picks the template.
  await tile.locator('button[aria-pressed]').last().click();
  await page.getByRole('button', { name: 'Customize Starter' }).click();
  await expect(page.locator('[data-preview-section=hero] [data-inline-field=title]')).toBeVisible({ timeout: 30_000 });
  await closeGuide(page);
}

const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first();

test.describe('Studio: editing on the Live preview', () => {
  test.skip(!PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await openStudio(page);
  });

  test('typing over words changes the page and the form, and Undo puts them back', async ({ page }) => {
    const title = page.locator('[data-preview-section=hero] [data-inline-field=title]');
    const before = (await title.textContent())?.trim() ?? '';
    await title.click();
    const box = page.getByTestId('inline-text-editor');
    await expect(box).toBeVisible();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Selam Fashion House');
    await page.keyboard.press('Enter');
    await expect(box).toHaveCount(0);
    await expect(title).toHaveText('Selam Fashion House');
    await expect(page.getByLabel('Business name', { exact: true }).first()).toHaveValue('Selam Fashion House');

    // Esc leaves the words as they were.
    const subtitle = page.locator('[data-preview-section=hero] [data-inline-field=subtitle]');
    const subtitleBefore = (await subtitle.textContent())?.trim() ?? '';
    await subtitle.click();
    await page.keyboard.type(' and more');
    await page.keyboard.press('Escape');
    await expect(subtitle).toHaveText(subtitleBefore);

    await undo(page).click();
    await expect(title).toHaveText(before);
  });

  test('"Add" puts words in a field that was empty', async ({ page }) => {
    const contact = page.locator('[data-preview-section=contact]');
    await contact.scrollIntoViewIfNeeded();
    await contact.click({ position: { x: 8, y: 8 } });
    const add = contact.locator('[data-add-word]').first();
    await expect(add).toBeVisible();
    const key = await add.getAttribute('data-add-word');
    await add.click();
    const box = page.getByTestId('inline-text-editor');
    await expect(box).toBeVisible();
    await page.keyboard.type('Mon–Sat 9:00–18:00');
    await page.keyboard.press('Enter');
    await expect(box).toHaveCount(0);
    await expect(contact.locator(`[data-inline-field="${key}"]`)).toHaveText('Mon–Sat 9:00–18:00');
    await expect(contact.locator(`[data-add-word="${key}"]`)).toHaveCount(0);
  });

  test('a wrong phone number is refused with a message, and a right one is saved', async ({ page }) => {
    const contact = page.locator('[data-preview-section=contact]');
    await contact.scrollIntoViewIfNeeded();
    const phone = contact.locator('[data-inline-detail=phone]');
    const url = page.url();
    await phone.click();
    expect(page.url()).toBe(url); // the link is not followed
    const box = page.getByTestId('inline-detail-editor');
    const input = box.getByRole('textbox');
    await expect(input).toBeFocused();
    await input.fill('call me');
    await page.keyboard.press('Enter');
    await expect(box.getByRole('alert')).toBeVisible();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill('+251 91 555 6677');
    await page.keyboard.press('Enter');
    await expect(box).toHaveCount(0);
    await expect(contact.locator('[data-inline-detail=phone]')).toHaveAttribute('href', /^tel:\+?251915556677$/);
    await expect(contact.locator('[data-inline-detail=phone]')).toBeFocused();
  });

  test('a list item moves on the page and in the form, and Undo moves it back', async ({ page }) => {
    const items = page.locator('[data-preview-section=items]');
    await items.scrollIntoViewIfNeeded();
    const names = () => items.locator('h3').evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ''));
    const before = await names();
    expect(before.length).toBeGreaterThan(1);
    await items.locator('h3').nth(1).hover();
    await page.getByRole('button', { name: `Move ${before[1]} earlier` }).click();
    await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
    // Focus stays on the moved item's buttons, now first ("earlier" is disabled there).
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('[data-item-toolbar]')?.getAttribute('data-item-toolbar'))).toBe('0');
    await undo(page).click();
    await expect.poll(names).toEqual(before);
  });

  test('the Words menu works with the keyboard alone, and focus comes back to it', async ({ page }) => {
    const hero = page.locator('[data-preview-section=hero]');
    const menuButton = hero.locator('[data-preview-toolbar] [data-words-menu]');
    await hero.locator('[data-preview-toolbar] button').first().focus();
    await page.keyboard.press('Tab');
    await expect(menuButton).toBeFocused();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(page.getByRole('menuitem').first()).toBeFocused();
    await expect(menu.getByRole('menuitem', { name: /Business name/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(menuButton).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Enter');
    const box = page.getByTestId('inline-text-editor');
    await expect(box).toBeVisible();
    await expect(box).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(box).toHaveCount(0);
    await expect(menuButton).toBeFocused();
  });

  test('the chosen section, with its tools and chips showing, has no WCAG 2.2 AA findings', async ({ page }) => {
    const contact = page.locator('[data-preview-section=contact]');
    await contact.scrollIntoViewIfNeeded();
    await contact.click({ position: { x: 8, y: 8 } });
    await expect(contact).toHaveAttribute('data-selected', 'true');
    await expect(contact.locator('[data-add-chips]')).toBeVisible();
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const res = await axe.run('[data-preview-section=contact]', {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    });
    expect(violations, violations.join('\n')).toEqual([]);
  });
});
