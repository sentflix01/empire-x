import { test, expect } from '@playwright/test';

/**
 * Content-Security-Policy (audit F-016): pages get a fresh script nonce on
 * every request, script-src has no 'unsafe-inline', the app runs without
 * CSP violations, and injected inline script does not run.
 */
const scriptSrc = (csp: string) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src ')) ?? '';

test('script-src uses a fresh nonce per request and no unsafe-inline', async ({ request }) => {
  const a = (await request.get('/landing')).headers()['content-security-policy'] ?? '';
  const b = (await request.get('/landing')).headers()['content-security-policy'] ?? '';
  const nonceA = /'nonce-([^']+)'/.exec(scriptSrc(a))?.[1];
  const nonceB = /'nonce-([^']+)'/.exec(scriptSrc(b))?.[1];
  expect(nonceA).toBeTruthy();
  expect(nonceA).not.toBe(nonceB);
  expect(scriptSrc(a)).toContain("'strict-dynamic'");
  expect(scriptSrc(a)).not.toContain("'unsafe-inline'");
  expect(a).toContain("object-src 'none'");
  expect(a).toContain("frame-ancestors 'none'");
});

test('the framework banner header is not sent', async ({ request }) => {
  expect((await request.get('/landing')).headers()['x-powered-by']).toBeUndefined();
});

// Playwright discourages waiting for 'networkidle': one slow image or
// background request can hold it open past the test timeout (it did on CI
// for /marketplace). The page loads, renders its main landmark, and gets a
// bounded quiet period for hydration and lazy chunks; anything still loading
// after that is logged so a slow request shows up in the CI log.
for (const path of ['/landing', '/login', '/feed', '/marketplace', '/nearby']) {
  test(`${path} runs without CSP violations`, async ({ page }) => {
    const violations: string[] = [];
    const inFlight = new Set<string>();
    page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) violations.push(m.text()); });
    page.on('request', (r) => inFlight.add(r.url()));
    page.on('requestfinished', (r) => inFlight.delete(r.url()));
    page.on('requestfailed', (r) => inFlight.delete(r.url()));
    await page.goto(path, { waitUntil: 'load' });
    await expect(page.locator('main').first()).toBeVisible();
    const idle = await page.waitForLoadState('networkidle', { timeout: 8_000 }).then(() => true, () => false);
    if (!idle) console.log(`[csp.spec] ${path}: still loading after 8 s:`, [...inFlight]);
    expect(violations).toEqual([]);
  });
}

// Injected markup (as in F-057) runs code through event handlers or
// javascript: URLs; <script> inside innerHTML never runs anyway. With
// 'strict-dynamic', scripts created by code that already runs are trusted by
// design (Next.js loads route chunks that way), so this checks markup only.
test('injected event handlers and javascript: links do not run', async ({ page }) => {
  // Same bounded wait as the page checks above: /marketplace prefetches product
  // pages, so waiting for networkidle could outlast the test timeout (it did on
  // CI for main, 25 Nov 2026). The policy applies from the document response,
  // so the rendered page is enough; the quiet period only lets hydration settle.
  await page.goto('/marketplace', { waitUntil: 'load' });
  await expect(page.locator('main').first()).toBeVisible();
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
  const ran = await page.evaluate(async () => {
    const w = window as unknown as { __injected?: string };
    const box = document.createElement('div');
    box.innerHTML = '<img src="data:," onerror="window.__injected = \'handler\'"><a id="csp-js-link" href="javascript:window.__injected=\'link\'">x</a>';
    document.body.appendChild(box);
    (document.getElementById('csp-js-link') as HTMLAnchorElement).click();
    await new Promise((r) => setTimeout(r, 300));
    return w.__injected ?? null;
  });
  expect(ran).toBeNull();
});
