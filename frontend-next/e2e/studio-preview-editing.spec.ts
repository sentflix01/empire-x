import { test, expect, type Page } from '@playwright/test';
import { openStudio, settled, STUDIO_PASSWORD } from './studio';

/**
 * Editing on Studio's Live preview (Steps 1–6, DECISIONS 2026-12-17 to
 * 2026-12-19), in a real browser against the real API (Step 7 part 2,
 * DECISIONS 2026-12-20), and dragging list items by their grip with a mouse
 * and with a finger (Step 8, DECISIONS 2026-12-20), and settings on the page
 * for sections and list items (Step 9, DECISIONS 2026-12-20), and the last
 * words on the page: facts in a line, and words the page does not show opened
 * in Settings from the Words menu (Step 10, DECISIONS 2026-12-21), and the
 * Settings panel opening beside its section (Step 11, DECISIONS 2026-12-21). Unit tests run in jsdom, which has no layout: these
 * check what only a browser shows — the words found on the page, the boxes
 * placed over them, focus coming back, and axe on the chosen section.
 *
 * CI runs them in Chromium (project chromium) and in Safari's engine (projects
 * studio-webkit and studio-iphone, Step 12). Tags: @phone, @chromium-only.
 *
 * Each test signs in and starts from the first Business & Commerce template
 * (e2e/studio.ts).
 */
const AXE = require.resolve('axe-core/axe.min.js');

const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first();

test.describe('Studio: editing on the Live preview', () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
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

  test('a list item dragged by its grip moves, Undo moves it back, and Esc cancels a drag', async ({ page }) => {
    const items = page.locator('[data-preview-section=items]');
    await items.scrollIntoViewIfNeeded();
    const names = () => items.locator('h3').evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ''));
    const before = await names();
    expect(before.length).toBeGreaterThan(1);
    const status = page.locator('[role=status]').filter({ hasText: /moved to place|stays in place/ });

    // Drag the first card onto the right half of the second: it lands in place 2.
    await items.locator('h3').first().hover();
    const grip = items.locator('[data-item-grip="0"]');
    await expect(grip).toBeVisible();
    const g = (await grip.boundingBox())!;
    const target = (await items.locator('h3').nth(1).boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width - 4, target.y + target.height / 2, { steps: 10 });
    await expect(page.locator('[data-item-drop-line]')).toBeVisible();
    await page.mouse.up();
    await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
    await expect(status).toHaveText(`${before[0]} moved to place 2 of ${before.length}.`);
    await expect(page.locator('[data-item-drop-line]')).toHaveCount(0);

    // One drop is one Undo step.
    await undo(page).click();
    await expect.poll(names).toEqual(before);

    // Esc during a drag leaves the order as it was. The first drop chose the section, which
    // scrolls it to the top of the preview, so its first card is brought back into view.
    await items.locator('h3').first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await items.locator('h3').first().hover();
    const g2 = (await grip.boundingBox())!;
    const target2 = (await items.locator('h3').nth(1).boundingBox())!;
    await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2);
    await page.mouse.down();
    await page.mouse.move(target2.x + target2.width - 4, target2.y + target2.height / 2, { steps: 10 });
    await expect(page.locator('[data-item-drop-line]')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('[data-item-drop-line]')).toHaveCount(0);
    await expect(status).toHaveText(`${before[0]} stays in place 1.`);
    expect(await names()).toEqual(before);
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
    // The toolbar fades in (150 ms); measured half-way, its words read as low contrast.
    await expect(contact.locator('[data-preview-toolbar]')).toHaveCSS('opacity', '1');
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

  test('a section\'s settings change on the page and in the form, and Esc and Undo work', async ({ page }) => {
    const hero = page.locator('[data-preview-section=hero]');
    const b = (await hero.boundingBox())!;
    await page.mouse.click(b.x + 8, b.y + b.height - 8);
    await expect(hero).toHaveAttribute('data-selected', 'true');
    const button = hero.getByRole('button', { name: /^Settings for / });
    await button.click();
    const panel = page.getByRole('dialog', { name: /^Settings: / });
    await expect(panel).toBeVisible();
    const call = panel.getByRole('switch', { name: 'Add a Call now button' });
    const was = await call.getAttribute('aria-checked');
    const hasCall = async () => /call now/i.test(await hero.innerText());
    const callBefore = await hasCall();
    await call.click();
    await expect(call).toHaveAttribute('aria-checked', was === 'true' ? 'false' : 'true');
    await expect.poll(hasCall).toBe(!callBefore);
    await expect(panel).toBeVisible(); // the panel stays open after a change
    // The form's switch and the panel's agree.
    const now = was === 'true' ? 'false' : 'true';
    await expect.poll(() => page.getByRole('switch', { name: 'Add a Call now button' }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-checked')))).toEqual([now, now]);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(button).toBeFocused();
    await undo(page).click();
    await expect.poll(hasCall).toBe(callBefore);
  });

  test('a list item\'s settings change on the page and in the form, and Undo puts them back', async ({ page }) => {
    const items = page.locator('[data-preview-section=items]');
    await items.scrollIntoViewIfNeeded();
    const first = items.locator('h3').first();
    const name = (await first.textContent())?.trim() ?? '';
    await first.hover();
    const button = page.getByRole('button', { name: `Settings for ${name}` });
    await button.click();
    const panel = page.getByRole('dialog', { name: `Settings: ${name}` });
    await expect(panel).toBeVisible();
    const soldOut = async () => /sold out/i.test(await items.innerText());
    expect(await soldOut()).toBe(false);
    await panel.getByLabel('Availability').selectOption('soldout');
    await expect.poll(soldOut).toBe(true);
    await expect(panel).toBeVisible();
    await expect(page.locator('#items-0-availability')).toHaveValue('soldout');

    await settled(panel);
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const res = await axe.run('[data-testid=settings-panel]', {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    });
    expect(violations, violations.join('\n')).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(button).toBeFocused();
    await undo(page).click();
    await expect.poll(soldOut).toBe(false);
    await expect(page.locator('#items-0-availability')).not.toHaveValue('soldout');
  });
});

test.describe('Studio: dragging a list item with a finger', { tag: '@phone' }, () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await openStudio(page);
  });

  test('a swipe on the grip scrolls; a short press lifts the item and the drop moves it', { tag: '@chromium-only' }, async ({ page }) => {
    // Real touches, sent through the Chrome DevTools Protocol; the next test covers other engines.
    await page.getByRole('tab', { name: /Preview/ }).click();
    const items = page.locator('[data-preview-section=items]');
    const names = () => items.locator('h3').evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ''));
    const before = await names();
    expect(before.length).toBeGreaterThan(1);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    // A tap on the card's padding (not on its words) shows its toolbar.
    const showGrip = async () => {
      await items.locator('h3').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const h = (await items.locator('h3').first().boundingBox())!;
      await page.touchscreen.tap(h.x + 2, h.y - 12);
      const grip = items.locator('[data-item-grip="0"]');
      await expect(grip).toBeVisible();
      return (await grip.boundingBox())!;
    };
    // Where the preview has scrolled to: its own scroll box (phone layout) and the window.
    const scrolled = () => items.evaluate((el) => {
      let y = window.scrollY;
      for (let e = el.parentElement; e; e = e.parentElement) y += e.scrollTop;
      return y;
    });

    // A quick swipe that starts on the grip scrolls the page and moves nothing.
    let g = await showGrip();
    const y0 = await scrolled();
    await touch('touchStart', g.x + g.width / 2, g.y + g.height / 2);
    for (let i = 1; i <= 8; i++) await touch('touchMove', g.x + g.width / 2, g.y + g.height / 2 - i * 25);
    await touch('touchEnd');
    await expect.poll(scrolled).toBeGreaterThan(y0 + 50);
    await expect(page.locator('[data-item-dragging]')).toHaveCount(0);
    expect(await names()).toEqual(before);
    // The page glides on after a swipe; a press then would only stop it.
    const still = async () => {
      let last = NaN;
      await expect.poll(async () => { const y = await scrolled(); const same = y === last; last = y; return same; }, { intervals: [200] }).toBe(true);
    };
    await still();

    // A short press lifts the first card; the finger then drops it on the right half of the second.
    await showGrip();
    await still();
    g = (await items.locator('[data-item-grip="0"]').boundingBox())!;
    const target = (await items.locator('h3').nth(1).boundingBox())!;
    await touch('touchStart', g.x + g.width / 2, g.y + g.height / 2);
    await expect(page.locator('[data-item-dragging]')).toHaveCount(1);
    const y1 = await scrolled();
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', g.x + g.width / 2 + (target.x + target.width - 6 - g.x - g.width / 2) * i / 10, g.y + g.height / 2 + (target.y + 10 - g.y - g.height / 2) * i / 10);
    }
    await expect(page.locator('[data-item-drop-line]')).toBeVisible();
    expect(Math.abs((await scrolled()) - y1)).toBeLessThan(4); // the page did not scroll under the finger
    await touch('touchEnd');
    await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
    await undo(page).click();
    await expect.poll(names).toEqual(before);
  });

  // In every engine. No browser but Chrome lets a test send a moving finger, so the page sends the
  // pointer events a finger makes; whether a swipe scrolls is checked above, in Chrome only.
  test('a finger resting on the grip lifts the item, the drop moves it, and Undo moves it back', async ({ page }) => {
    await page.getByRole('tab', { name: /Preview/ }).click();
    const items = page.locator('[data-preview-section=items]');
    const names = () => items.locator('h3').evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ''));
    const before = await names();
    expect(before.length).toBeGreaterThan(1);
    await items.locator('h3').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const h = (await items.locator('h3').first().boundingBox())!;
    await page.touchscreen.tap(h.x + 2, h.y - 12);
    const grip = items.locator('[data-item-grip="0"]');
    await expect(grip).toBeVisible();
    const g = (await grip.boundingBox())!;
    const target = (await items.locator('h3').nth(1).boundingBox())!;
    const finger = (type: string, clientX: number, clientY: number) => grip.evaluate((el, e) => {
      el.dispatchEvent(new PointerEvent(e.type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }));
    }, { type, clientX, clientY });
    await finger('pointerdown', g.x + g.width / 2, g.y + g.height / 2);
    await expect(page.locator('[data-item-dragging]')).toHaveCount(1);
    await finger('pointermove', target.x + target.width - 6, target.y + 10);
    await expect(page.locator('[data-item-drop-line]')).toBeVisible();
    await finger('pointerup', target.x + target.width - 6, target.y + 10);
    await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
    await undo(page).click();
    await expect.poll(names).toEqual(before);
  });

  test('one tap on a card shows its tools, and its settings open in a sheet', async ({ page }) => {
    await page.getByRole('tab', { name: /Preview/ }).click();
    const items = page.locator('[data-preview-section=items]');
    const first = items.locator('h3').first();
    await first.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const name = (await first.textContent())?.trim() ?? '';
    const h = (await first.boundingBox())!;
    // The first tap on a section not chosen yet (the browser sends a mouse-leave after it).
    await page.touchscreen.tap(h.x + 2, h.y - 12);
    const button = page.getByRole('button', { name: `Settings for ${name}` });
    await expect(button).toBeVisible();
    await page.waitForTimeout(300);
    await expect(button).toBeVisible();
    await button.tap();
    const sheet = page.getByRole('dialog', { name: `Settings: ${name}` });
    await expect(sheet).toBeVisible();
    const sb = (await sheet.boundingBox())!;
    expect(Math.round(sb.y + sb.height)).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1); // a sheet at the bottom
    const soldOut = async () => /sold out/i.test(await items.innerText());
    await sheet.getByLabel('Availability').selectOption('soldout');
    await expect.poll(soldOut).toBe(true);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await undo(page).click();
    await expect.poll(soldOut).toBe(false);
  });
});

test.describe('Studio: a section\'s Settings beside it', () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(() => { test.setTimeout(120_000); });

  // Step 11 (flag studio_settings_beside, DECISIONS 2026-12-21): the panel opens beside
  // its section, over the form column, so the change it makes stays in view.
  test('a section\'s Settings open beside it: the page stays in view and the panel moves with it', async ({ page }) => {
    await openStudio(page, { sample: 'Premium' });
    const hero = page.locator('[data-preview-section=hero]');
    const b = (await hero.boundingBox())!;
    await page.mouse.click(b.x + 8, b.y + b.height - 8);
    const button = hero.getByRole('button', { name: /^Settings for / });
    await button.click();
    const panel = page.getByRole('dialog', { name: /^Settings: / });
    await expect(panel).toHaveAttribute('data-placement', 'beside');
    const p = (await panel.boundingBox())!;
    const s = (await hero.boundingBox())!;
    expect(p.x + p.width).toBeLessThanOrEqual(s.x);
    expect(p.x).toBeGreaterThanOrEqual(0);
    // What it adds shows on the page, with nothing over it.
    const call = panel.getByRole('switch', { name: 'Add a Call now button' });
    if ((await call.getAttribute('aria-checked')) !== 'true') await call.click();
    const shown = hero.getByText('Call now', { exact: true }).first();
    await expect(shown).toBeVisible();
    expect(await shown.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(top && (el.contains(top) || top.contains(el)));
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();

    // The preview scrolls in its own box: the panel moves with its section.
    const offer = page.locator('[data-preview-section=offer]');
    const o = (await offer.boundingBox())!;
    await page.mouse.click(o.x + 8, o.y + o.height - 8);
    const offerButton = offer.getByRole('button', { name: /^Settings for / });
    await offerButton.click();
    await expect(panel).toHaveAttribute('data-placement', 'beside');
    // Level with its button once the preview has scrolled to the section.
    const gap = async () => Math.abs((await panel.boundingBox())!.y - (await offerButton.boundingBox())!.y);
    await expect.poll(gap).toBeLessThan(2);
    const before = (await offerButton.boundingBox())!.y;
    await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2);
    await page.mouse.wheel(0, 80);
    await expect.poll(async () => (await offerButton.boundingBox())!.y).toBeLessThan(before - 40);
    await expect.poll(gap).toBeLessThan(2);
    await page.keyboard.press('Escape');
    await expect(offerButton).toBeFocused();
  });
});

test.describe('Studio: the last words on the page', () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(() => { test.setTimeout(120_000); });

  test('a car\'s mileage, inside its line of facts, is typed over; the form follows and Undo puts it back', async ({ page }) => {
    await openStudio(page, { category: 'Transport & Logistics', template: 'Vehicle Import', sample: 'Premium' });
    const cars = page.locator('[data-preview-section=vehicles_for_sale]');
    await cars.scrollIntoViewIfNeeded();
    const line = cars.getByTestId('vehicle-facts').first();
    const before = (await line.textContent()) ?? '';
    const mileage = cars.locator('[data-inline-field="vehicles.0.mileage"]');
    await mileage.click();
    const box = page.getByTestId('inline-text-editor');
    await expect(box).toBeVisible();
    // The box sits over the fact itself, not over the whole line.
    const [b, m] = [(await box.boundingBox())!, (await mileage.boundingBox())!];
    expect(Math.abs(b.x - m.x)).toBeLessThan(4);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('99,999 km');
    await page.keyboard.press('Enter');
    await expect(box).toHaveCount(0);
    await expect(line).toContainText('99,999 km');
    await expect(page.locator('#vehicles-0-mileage')).toHaveValue('99,999 km');
    await undo(page).click();
    await expect(line).toHaveText(before);
  });

  test('words the page does not show open in Settings from the Words menu; quick typing is kept and one Undo puts it back', async ({ page }) => {
    await openStudio(page, { category: 'Transport & Logistics' });
    const quote = page.locator('[data-preview-section=quote_request]');
    await quote.scrollIntoViewIfNeeded();
    await quote.click({ position: { x: 8, y: 8 } });
    await quote.locator('[data-preview-toolbar] [data-words-menu]').click();
    const entry = page.getByRole('menuitem').filter({ hasText: /^Services to choose from/ });
    await expect(entry).toContainText('Not shown on the page: opens Settings');
    await entry.click();
    const panel = page.getByRole('dialog', { name: /^Settings: / });
    const field = panel.getByLabel('Services to choose from (optional)');
    await expect(field).toBeFocused();
    const before = await field.inputValue();
    // Keys with no pause: the preview's data arrives a moment late and must not undo them.
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Parcels, Documents, Furniture');
    await expect(field).toHaveValue('Parcels, Documents, Furniture');

    await settled(panel);
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const res = await axe.run('[data-testid=settings-panel]', {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    });
    expect(violations, violations.join('\n')).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    const form = page.getByLabel('Services to choose from (optional)', { exact: true }).first();
    await expect(form).toHaveValue('Parcels, Documents, Furniture');
    await undo(page).click();
    await expect(form).toHaveValue(before);
  });
});

test.describe('Studio: the last words on the page, on a phone', { tag: '@phone' }, () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(() => { test.setTimeout(120_000); });

  test('a tap on a car\'s fact opens the typing box over it', async ({ page }) => {
    await openStudio(page, { category: 'Transport & Logistics', template: 'Vehicle Import', sample: 'Premium' });
    await page.getByRole('tab', { name: /Preview/ }).click();
    const cars = page.locator('[data-preview-section=vehicles_for_sale]');
    const mileage = cars.locator('[data-inline-field="vehicles.0.mileage"]');
    await mileage.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await mileage.tap();
    const box = page.getByTestId('inline-text-editor');
    await expect(box).toBeVisible();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('120,000 km');
    await page.keyboard.press('Enter');
    await expect(cars.getByTestId('vehicle-facts').first()).toContainText('120,000 km');
  });
});

// Step 13 (flag studio_form_hidden_default, DECISIONS 2026-12-21): no form until the owner asks for it.
test.describe('Studio: the form starts hidden', () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(() => { test.setTimeout(120_000); });

  test('Studio opens on the page alone; "Show form" brings the form back and is remembered', async ({ page }) => {
    await openStudio(page, { form: 'default' });
    const formField = page.getByLabel('Business name', { exact: true });
    await expect(formField).toHaveCount(0);
    // A reload opens on the page too, and the form is not drawn even for a moment.
    await page.addInitScript(() => {
      const w = window as unknown as { __formSeen: boolean };
      w.__formSeen = false;
      new MutationObserver(() => { if (document.querySelector('[id^="builder-section-"]')) w.__formSeen = true; })
        .observe(document, { childList: true, subtree: true });
    });
    await page.goto('/showroom/create?step=3');
    const title = page.locator('[data-preview-section=hero] [data-inline-field=title]');
    await expect(title).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => (window as unknown as { __formSeen: boolean }).__formSeen)).toBe(false);
    // The one-time hint takes its own strip above the page, and meets WCAG AA.
    const hint = page.getByTestId('studio-page-hint');
    await expect(hint).toContainText('Click or tap anything on the page to change it.');
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const res = await axe.run('[data-testid=studio-page-hint]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
      return res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    });
    expect(violations).toEqual([]);
    // Typing on the page needs no form, and the form agrees once shown.
    await title.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Selam Fashion House');
    await page.keyboard.press('Enter');
    await expect(title).toHaveText('Selam Fashion House');
    await expect(hint).toBeVisible(); // it does not move the page under someone typing
    await hint.getByRole('button', { name: 'Show form' }).focus();
    await page.keyboard.press('Enter');
    await expect(hint).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hide form' })).toBeFocused();
    await expect(formField.first()).toHaveValue('Selam Fashion House');
    await page.reload();
    await expect(formField.first()).toBeVisible({ timeout: 30_000 });
  });

  test('Publish opens the field it stopped on, and "% filled" lists what is left', async ({ page }) => {
    await openStudio(page, { form: 'default', category: 'Transport & Logistics', template: 'Courier Service' });
    const publish = page.getByRole('button', { name: /^Publish/ });
    const panel = page.getByTestId('preview-edit-panel');
    const focusInPanel = () => panel.evaluate((el) => el !== document.activeElement && el.contains(document.activeElement)
      && (document.activeElement as HTMLElement).getBoundingClientRect().height > 1).catch(() => false);
    await publish.click();
    await expect.poll(focusInPanel).toBe(true); // something the owner can see, not a hidden input
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(publish).toBeFocused();
    // The list, by keyboard only.
    const filled = page.getByRole('button', { name: /% filled/ });
    await filled.focus();
    await page.keyboard.press('Enter');
    const list = page.getByTestId('left-to-do');
    await expect(list.getByRole('heading', { name: /^Before you can publish/ })).toBeVisible();
    await settled(list);
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(ctx: unknown, opts: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const res = await axe.run('[data-testid=left-to-do]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
      return res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    });
    expect(violations).toEqual([]);
    const row = list.getByRole('button').first();
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(list).toHaveCount(0);
    await expect.poll(focusInPanel).toBe(true);
    await page.waitForTimeout(500); // the list has finished closing and did not take the focus back
    expect(await focusInPanel()).toBe(true);
  });
});

test.describe('Studio: what is left, on a phone', { tag: '@phone' }, () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(() => { test.setTimeout(120_000); });

  test('the whole list fits the screen, its last row can be reached, and it opens the Edit tab at that field', async ({ page }) => {
    await openStudio(page, { form: 'default', category: 'Transport & Logistics', template: 'Courier Service' });
    await page.getByRole('tab', { name: /Sections/ }).click();
    await page.getByRole('button', { name: /% filled/ }).click();
    const list = page.getByTestId('left-to-do');
    // Measured once it has settled: the list opens with a short animation.
    await expect.poll(async () => { const b = await list.boundingBox(); return b !== null && b.x >= 0 && b.x + b.width <= 390 && b.y + b.height <= 844; }).toBe(true);
    // Esc closes the list only; the Sections sheet stays and the focus goes back to the button.
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(page.getByRole('button', { name: /% filled/ })).toBeFocused();
    await page.keyboard.press('Enter');
    const last = list.getByRole('button').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(page.getByRole('tab', { name: /Edit/ })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('[id^="builder-section-"]')?.id ?? '')).toBe('builder-section-contact');
  });
});
