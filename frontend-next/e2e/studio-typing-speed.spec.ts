import { test, expect, type Page } from '@playwright/test';
import { SECTION_TYPES } from '../lib/builderSections';
import { closeGuide, openStudio, STUDIO_PASSWORD } from './studio';

/**
 * Speed guard for Studio (Step 7 part 3, DECISIONS 2026-12-20). A very large
 * page (every section, 24 products) on a CPU slowed 4×, as Chrome DevTools
 * stands in for a mid-range phone. Each key press or click is timed with the
 * Event Timing API, the slowest event of each interaction, as Interaction to
 * Next Paint (INP) counts it.
 *
 * The target is INP's "good" limit, 200 ms (measured: 48–192 ms at p75 after
 * part 1, up to 1,272 ms before). This guard fails only on a gross regression,
 * a p75 over 3× the target, so a slower CI machine or a busy moment does not
 * fail it, while something like the 51-section redraw fixed in part 1 does.
 * Each run's numbers are attached to the test result.
 */
const TARGET_MS = 200;
const GUARD_MS = 3 * TARGET_MS;
const CPU_SLOWDOWN = 4;
const TEXT = ' and friends';

/** Keeps the slowest event of each interaction (Event Timing API). */
function watchInteractions() {
  const w = window as unknown as { __interactions: Record<number, number> };
  w.__interactions = {};
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as Array<PerformanceEntry & { interactionId?: number }>) {
      if (e.interactionId) w.__interactions[e.interactionId] = Math.max(w.__interactions[e.interactionId] ?? 0, e.duration);
    }
  }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
}

/** p75 of the interactions since the last call; ones under 16 ms are not reported and count as 8. */
async function p75(page: Page, count: number): Promise<{ p75: number; max: number; all: number[] }> {
  const seen = await page.evaluate(() => {
    const w = window as unknown as { __interactions: Record<number, number> };
    const v = Object.values(w.__interactions);
    w.__interactions = {};
    return v;
  });
  const all = [...Array(Math.max(0, count - seen.length)).fill(8), ...seen].sort((a, b) => a - b);
  return { p75: Math.round(all[Math.min(all.length - 1, Math.floor(0.75 * all.length))]), max: Math.round(all[all.length - 1]), all: all.map(Math.round) };
}

test.describe('Studio typing speed', () => {
  test.skip(!STUDIO_PASSWORD, 'E2E_TEST_PASSWORD is not set');
  test.use({ viewport: { width: 1440, height: 900 } });

  test(`typing and choosing a section on a large page stay under ${GUARD_MS} ms (p75, CPU slowed ${CPU_SLOWDOWN}×)`, async ({ page }) => {
    test.setTimeout(240_000);
    await openStudio(page);
    // The draft gets 24 products, then the page every section (`add` appends them).
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('nodbusiness_builder_draft:') && !k.includes(':server_id') && !k.endsWith(':older'));
      if (!key) throw new Error('no Studio draft');
      const draft = JSON.parse(localStorage.getItem(key)!);
      const base: Array<Record<string, unknown>> = draft.formData.items?.length ? draft.formData.items : [{ name: 'Item' }];
      draft.formData.items = Array.from({ length: 24 }, (_, i) => ({ ...base[i % base.length], name: `${base[i % base.length].name ?? 'Item'} ${i + 1}` }));
      localStorage.setItem(key, JSON.stringify(draft));
    });
    await page.addInitScript(watchInteractions);
    await page.goto(`/showroom/create?step=3&add=${SECTION_TYPES.map((s) => s.key).join(',')}`);
    const hero = page.locator('[data-preview-section=hero]');
    await expect(hero.locator('[data-inline-field=title]')).toBeVisible({ timeout: 60_000 });
    await closeGuide(page);
    const sections = await page.locator('[data-preview-section]').count();
    expect(sections).toBeGreaterThan(40);
    await page.waitForTimeout(2000); // photos and catalogue settle

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
    const results: Record<string, { p75: number; max: number; all: number[] }> = {};
    try {
      // Typing in the form.
      const field = page.getByLabel('Business name', { exact: true }).first();
      await field.scrollIntoViewIfNeeded();
      await field.click();
      await page.keyboard.press('End');
      await p75(page, 0);
      await page.keyboard.type(TEXT, { delay: 120 });
      await page.waitForTimeout(1500);
      results.form = await p75(page, TEXT.length);

      // Typing on the page, in the box over the business name.
      await hero.scrollIntoViewIfNeeded();
      await hero.locator('[data-inline-field=title]').click();
      await expect(page.getByTestId('inline-text-editor')).toBeFocused();
      await page.keyboard.press('End');
      await p75(page, 0);
      await page.keyboard.type(TEXT, { delay: 120 });
      await page.waitForTimeout(1500);
      results.page = await p75(page, TEXT.length);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);

      // Choosing other sections by clicking them.
      await p75(page, 0);
      const keys = ['about', 'contact', 'items', 'faq'];
      for (const key of keys) {
        const section = page.locator(`[data-preview-section="${key}"]`);
        await section.scrollIntoViewIfNeeded();
        const box = (await section.boundingBox())!;
        await page.mouse.click(box.x + 6, box.y + box.height - 6);
        await page.waitForTimeout(700);
      }
      results.choose = await p75(page, keys.length);
    } finally {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    }

    const summary = `${sections} sections, CPU ${CPU_SLOWDOWN}×; p75 / max ms: form ${results.form.p75} / ${results.form.max}, `
      + `on the page ${results.page.p75} / ${results.page.max}, choosing a section ${results.choose.p75} / ${results.choose.max}`;
    test.info().annotations.push({ type: 'studio-speed', description: summary });
    console.log(`Studio typing speed: ${summary}`);
    expect.soft(results.form.p75, `typing in the form: ${results.form.all.join(', ')} ms`).toBeLessThanOrEqual(GUARD_MS);
    expect.soft(results.page.p75, `typing on the page: ${results.page.all.join(', ')} ms`).toBeLessThanOrEqual(GUARD_MS);
    expect.soft(results.choose.p75, `choosing a section: ${results.choose.all.join(', ')} ms`).toBeLessThanOrEqual(GUARD_MS);
  });
});
