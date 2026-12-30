// TEMPORARY DIAGNOSTIC, never merged: records why the floating buttons untuck in Safari's engine.
import { test, expect, devices } from '@playwright/test';
for (let n = 0; n < 40; n++) test(`diag ${n}`, async ({ browser }) => {
  const { defaultBrowserType: _d, ...profile } = devices['iPhone 14'];
  const context = await browser.newContext({ ...profile, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.route('**/api/flags/page-guided-tours', (r) => r.fulfill({ json: { name: 'page_guided_tours', enabled_for_user: true } }));
  await page.addInitScript(() => { try { localStorage.setItem('theme', 'light'); } catch { /* */ } });
  await page.goto('/landing', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo({ top: document.querySelector('[data-testid="landing-hero"]')!.getBoundingClientRect().bottom + window.scrollY - 80, behavior: 'instant' }));
  await expect(page.locator('[data-floating-launcher]')).toHaveCount(2);
  await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }));
  await expect(page.locator('[data-tucked]')).toHaveCount(2);
  await page.waitForTimeout(400);
  const out = await page.evaluate(async () => {
    const T = performance.now(); const t = () => Math.round(performance.now() - T);
    const de = document.documentElement; let want = window.scrollY; const log: unknown[] = []; const out: unknown[] = [];
    const add = (x: unknown[]) => { log.push([t(), ...x]); if (log.length > 14) log.shift(); };
    const state = () => ['want', want, 'y', window.scrollY, 'pageY', Math.round(-de.getBoundingClientRect().top), 'sh', de.scrollHeight, 'ih', window.innerHeight, 'iw', window.innerWidth, 'vv', Math.round(window.visualViewport!.height), window.visualViewport!.offsetTop];
    window.addEventListener('scroll', () => add(['scroll', ...state()]), { capture: true, passive: true });
    window.addEventListener('resize', () => add(['resize', ...state()]), true);
    const ro = new ResizeObserver((es) => es.forEach((e) => add(['size', e.target.tagName, (e.target.getAttribute('data-testid') || e.target.id || String(e.target.className)).slice(0, 40), Math.round(e.contentRect.height)])));
    document.querySelectorAll('main, main section, main img, footer').forEach((e) => ro.observe(e));
    const bs = [...document.querySelectorAll('[data-floating-launcher]')];
    const mo = new MutationObserver((ms) => ms.forEach((m) => out.push([t(), (m.target as Element).hasAttribute('data-tucked') ? 'tuck' : 'UNTUCK', ...state(), 'before:', JSON.stringify(log)])));
    bs.forEach((b) => mo.observe(b, { attributes: true, attributeFilter: ['data-tucked'] }));
    const end = de.scrollHeight - window.innerHeight; let wide = '';
    for (let y = window.scrollY; y <= end; y += 120) {
      want = y; window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
      const now = [...document.querySelectorAll('[data-floating-launcher]')];
      if (now.some((b, i) => b !== bs[i])) wide += ` remount@${y}`;
      for (const b of now) { const s = de.clientWidth - b.getBoundingClientRect().left; if (s < 16 || s > 20) wide += ` ${Math.round(s)}@${y}`; }
    }
    return { ms: t(), wide, out };
  });
  if (out.wide || out.out.length) console.log(`DIAG ${n} ${JSON.stringify(out)}`); else console.log(`DIAG ${n} ok ${out.ms}ms`);
  await context.close();
});
