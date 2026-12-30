import { test, expect, devices, type Browser, type Page } from '@playwright/test';

/**
 * Landing hero on every device (owner, 2026-11-14: "make sure everything works on
 * all devices, no guesswork"). For each device profile, in light and dark and in
 * English and Amharic, with the page-guide flag ON (as on production), it checks:
 *   1. the hero is never taller than the screen (100% of the viewport height), except on
 *      phones and tablets at least 600 px tall, where it grows to hold the whole video
 *      slider (2026-12-22);
 *   2. every visible hero element is fully inside the hero and the screen, and no
 *      text is clipped;
 *   3. the header controls are fully on screen and do not overlap;
 *   4. there is no sideways scroll;
 *   5. on a first visit nothing covers the buttons: "Start free" goes to
 *      /register; the theme toggle keeps the dark hero and changes only the
 *      "Start free" buttons; the language button switches the page language;
 *   6. the logo is left-aligned with the headline and grows with the screen; the
 *      lead shows on every portrait phone; phones and tablets at least 600 px tall
 *      show the video slider under the buttons, whole and inside the hero, its title
 *      on the phone's screen; desktop shows it beside the text, its title under the
 *      phone; the arrows and title work (decision 2026-12-22, "Landing hero: a video
 *      slider with four real-app previews");
 *   7. the globe turns slowly (720° over a minute), rests, and turns again; the
 *      logo has no play/pause button; with reduced motion it never turns;
 *   8. axe (WCAG 2.2 AA) finds no contrast, name or target-size problems in the
 *      header and hero.
 * Runs in the landing-chromium project, and in landing-webkit (Safari's engine, used
 * by every iPhone browser) where WebKit is installed (CI). CI runs each in its own job.
 */
// Playwright compiles specs as CommonJS, so require is available.
const AXE = require.resolve('axe-core/axe.min.js');

const PROFILES: Record<string, Parameters<Browser['newContext']>[0]> = {
  'Small phone 320×568': { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  'iPhone SE': devices['iPhone SE'],
  'iPhone 14': devices['iPhone 14'],
  'iPhone 15 Pro Max': devices['iPhone 15 Pro Max'],
  'Pixel 7': devices['Pixel 7'],
  'Galaxy S9+': devices['Galaxy S9+'],
  'iPhone 14 landscape': devices['iPhone 14 landscape'],
  'iPad Mini': devices['iPad Mini'],
  'iPad Pro 11 landscape': devices['iPad Pro 11 landscape'],
  'Laptop 1280×720': { viewport: { width: 1280, height: 720 } },
  'Laptop 1366×768': { viewport: { width: 1366, height: 768 } },
  'Laptop 1440×900': { viewport: { width: 1440, height: 900 } },
  'Laptop 1536×864': { viewport: { width: 1536, height: 864 } },
  'Desktop 1920×1080': { viewport: { width: 1920, height: 1080 } },
  'Desktop 2560×1440': { viewport: { width: 2560, height: 1440 } },
};

/** Device profile options without the engine choice (the project picks the engine). */
function contextOptions(profile: Parameters<Browser['newContext']>[0], extra: Parameters<Browser['newContext']>[0] = {}) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { defaultBrowserType, ...rest } = (profile ?? {}) as Record<string, unknown> & { defaultBrowserType?: string };
  // A fresh visitor: no tours marked as seen, no saved theme or language.
  return { ...rest, storageState: { cookies: [], origins: [] }, ...extra } as Parameters<Browser['newContext']>[0];
}

async function openLanding(page: Page, theme: 'light' | 'dark') {
  // As on production: the guide flag is on. The landing page must still not be covered.
  await page.route('**/api/flags/page-guided-tours', (route) => route.fulfill({ json: { name: 'page_guided_tours', enabled_for_user: true } }));
  await page.addInitScript((t) => { try { localStorage.setItem('theme', t); } catch { /* private mode */ } }, theme);
  await page.goto('/landing', { waitUntil: 'networkidle' });
  // The splash shows once per session and leaves within a second.
  await expect(page.locator('[role="status"][aria-label="Loading Nodbusiness"]')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
}

/** Layout facts measured in the page: what the checks below assert on. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const box = (el: Element | null) => {
      if (!el) return null;
      const s = getComputedStyle(el as HTMLElement);
      const r = el.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || r.width === 0 || r.height === 0) return null;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
    };
    const hero = document.querySelector('[data-testid="landing-hero"]')!;
    const heroBox = box(hero)!;
    const named: Record<string, Element | null> = {
      logo: hero.querySelector('[data-testid="globe-logo"]'),
      headline: hero.querySelector('h1'),
      lead: hero.querySelector('h1 + p'),
      startFree: hero.querySelector('[data-testid="hero-start"]'),
      tryDemo: [...hero.querySelectorAll('button')].find((b) => /try (the )?demo|demo account/i.test(b.textContent ?? '') || /ዲሞ|ማሳያ/.test(b.textContent ?? '')) ?? null,
      guest: hero.querySelector('[data-page-guide="landing-guest"]'),
      media: hero.querySelector('[data-testid="hero-media"]'),
      // The video slider on phones and tablets at least 600 px tall: the phone, its arrows, the
      // title on its screen and the dots, all inside the hero.
      shot: hero.querySelector('[data-testid="hero-shot"] [role="group"]'),
      shotPrev: hero.querySelector('[data-testid="hero-prev"]'),
      shotNext: hero.querySelector('[data-testid="hero-next"]'),
      shotTitle: hero.querySelector('[data-testid="hero-shot"] [role="group"] button[aria-haspopup="dialog"]'),
      shotDots: hero.querySelector('[data-testid="hero-dots"]'),
      // The desktop slider: arrows beside the phone, the title under it.
      deskPrev: hero.querySelector('[data-testid="desk-prev"]'),
      deskNext: hero.querySelector('[data-testid="desk-next"]'),
      deskDots: hero.querySelector('[data-testid="desk-dots"]'),
      smallWatch: [...hero.querySelectorAll('button')].find((b) => /Watch how it works/.test(b.textContent ?? '') && !b.closest('[role="region"]')) ?? null,
    };
    const items = Object.fromEntries(Object.entries(named).map(([k, el]) => [k, box(el)]));
    const clipped = [...hero.querySelectorAll('h1, h1 + p, a, button')]
      .filter((el) => box(el))
      .filter((el) => (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1)
      .map((el) => (el.textContent ?? '').trim().slice(0, 40));
    const nav = document.querySelector('nav[data-page-guide="landing-nav"]')!;
    const controls = [...nav.querySelectorAll('a, button')].map((el) => ({ name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), box: box(el) })).filter((c) => c.box);
    // Contrast of each hero text against every colour of the hero gradient (axe cannot
    // measure text on gradients and reports them as "incomplete").
    // Any CSS colour (rgb, oklab, color(srgb …)) to [r, g, b, a] through a 1×1 canvas.
    const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgb = (c: string) => {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = '#000'; pixel.fillStyle = c; pixel.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const lum = ([r, g, b]: number[]) => [r, g, b].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
    // The hero's base colour plus each gradient colour laid over it (a see-through glow shows
    // the base through it), so text is checked against every colour a visitor can see.
    const base = rgb(getComputedStyle(hero).backgroundColor);
    const over = ([r, g, b, a]: number[]) => [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a), 1];
    const stops = [base, ...(getComputedStyle(hero).backgroundImage.match(/(?:rgba?|oklab|oklch|color)\([^)]+\)/g) ?? []).map(rgb).map(over)];
    const textEls: [string, Element | null][] = [
      ['headline', hero.querySelector('h1')], ['lead', hero.querySelector('h1 + p')],
      ['tryDemo', hero.querySelector('[data-page-guide="landing-demo-btn"]')], ['guest', hero.querySelector('[data-page-guide="landing-guest"]')],
      ['label', hero.querySelector('h1')?.previousElementSibling ?? null], ['steps', hero.querySelector('ol li')],
    ];
    const contrast = textEls.filter(([, el]) => box(el)).map(([key, el]) => {
      const [r, g, b, a] = rgb(getComputedStyle(el!).color);
      const worst = Math.min(...stops.map((bg) => {
        const fg = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
        const [l1, l2] = [lum(fg), lum(bg)].sort((x, y) => y - x);
        return (l1 + 0.05) / (l2 + 0.05);
      }));
      const large = parseFloat(getComputedStyle(el!).fontSize) >= 24;
      return { key, worst: Math.round(worst * 100) / 100, needed: large ? 3 : 4.5 };
    });
    // "Start free" must stand out from the hero: its edge (the white ring in light, the
    // white button in dark) at least 3:1 against every gradient colour (WCAG 1.4.11).
    const start = hero.querySelector('[data-testid="hero-start"]')!;
    const ss = getComputedStyle(start);
    const edgeColours = [ss.backgroundColor, ...(ss.boxShadow.match(/(?:rgba?|oklab|oklch|color)\([^)]+\)/g) ?? [])].map(rgb).filter((c) => c[3] > 0.5);
    const startEdge = Math.max(...edgeColours.map((c) => Math.min(...stops.map((bg) => {
      const fg = [c[0] * c[3] + bg[0] * (1 - c[3]), c[1] * c[3] + bg[1] * (1 - c[3]), c[2] * c[3] + bg[2] * (1 - c[3])];
      const [l1, l2] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    }))));
    const header = document.querySelector('[data-testid="header-start"]')!;
    return {
      vw, vh, hero: heroBox, items, clipped, controls, contrast, stops: stops.length, heroColour: base,
      startEdge: Math.round(startEdge * 100) / 100,
      startFreeBg: ss.backgroundColor,
      headerStartBg: getComputedStyle(header).backgroundColor,
      headerBg: getComputedStyle(document.querySelector('header')!).backgroundColor,
      footerBg: getComputedStyle(document.querySelector('footer')!).backgroundColor,
      scrollWidth: document.documentElement.scrollWidth,
      heroBackground: getComputedStyle(hero).backgroundImage,
      headlineColor: getComputedStyle(hero.querySelector('h1')!).color,
      headlineText: hero.querySelector('h1')!.textContent,
    };
  });
}

type Facts = Awaited<ReturnType<typeof measure>>;

function assertFits(f: Facts, where: string) {
  // 1. Never taller than the screen, except on phones and tablets at least 600 px tall, where
  //    it grows to hold the whole video slider (and is at least one screen tall).
  const grows = f.vw < 1024 && f.vh >= 600;
  if (grows) {
    expect(f.hero.height, `${where}: hero at least one screen`).toBeGreaterThanOrEqual(f.vh - 1);
  } else {
    expect(f.hero.height, `${where}: hero height ${f.hero.height} vs screen ${f.vh}`).toBeLessThanOrEqual(f.vh + 1);
    expect(f.hero.bottom, `${where}: hero bottom`).toBeLessThanOrEqual(f.vh + 1);
  }
  // 2. Everything that should be in the hero is there and fully inside it and the screen.
  for (const key of ['logo', 'headline', 'startFree', 'tryDemo', 'guest']) expect(f.items[key], `${where}: ${key} is shown`).not.toBeNull();
  // The lead shows on every portrait screen; only very short (landscape phone) screens drop it.
  if (f.vh >= 420) expect(f.items.lead, `${where}: lead is shown`).not.toBeNull();
  // The logo sits at the left, in line with the headline, and grows with the screen up to 16rem.
  expect(Math.abs(f.items.logo!.left - f.items.headline!.left), `${where}: logo left-aligned with the headline`).toBeLessThanOrEqual(2);
  expect(f.items.logo!.width, `${where}: logo width`).toBeLessThanOrEqual(256.5);
  // Desktop: the video slider beside the text, with its arrows and dots, inside the one-screen hero.
  if (f.vw >= 1024) {
    for (const key of ['media', 'deskPrev', 'deskNext', 'deskDots']) expect(f.items[key], `${where}: desktop slider ${key}`).not.toBeNull();
  } else expect(f.items.media, `${where}: no desktop slider on phones and tablets`).toBeNull();
  // Phones and tablets at least 600 px tall: the content at the top and the video slider under
  // "Or explore as a guest", whole (phone, arrows, title on its screen, dots) and inside the hero;
  // the small Watch link steps aside. Shorter screens and desktop have no phone slider.
  if (grows) {
    for (const key of ['shot', 'shotPrev', 'shotNext', 'shotTitle', 'shotDots']) expect(f.items[key], `${where}: phone slider ${key}`).not.toBeNull();
    expect(f.items.shot!.top, `${where}: phone under the guest link`).toBeGreaterThanOrEqual(f.items.guest!.bottom);
    expect(f.items.shotTitle!.top, `${where}: title on the phone's screen`).toBeGreaterThanOrEqual(f.items.shot!.top);
    expect(f.items.shotTitle!.bottom, `${where}: title on the phone's screen`).toBeLessThanOrEqual(f.items.shot!.bottom);
    expect(f.items.smallWatch, `${where}: no second, small Watch link`).toBeNull();
  } else expect(f.items.shot, `${where}: no phone slider on short screens or desktop`).toBeNull();
  for (const [key, b] of Object.entries(f.items)) {
    if (!b) continue;
    expect(b.top, `${where}: ${key} top inside hero`).toBeGreaterThanOrEqual(f.hero.top - 1);
    expect(b.bottom, `${where}: ${key} bottom inside hero`).toBeLessThanOrEqual(f.hero.bottom + 1);
    expect(b.left, `${where}: ${key} left on screen`).toBeGreaterThanOrEqual(-1);
    expect(b.right, `${where}: ${key} right on screen`).toBeLessThanOrEqual(f.vw + 1);
  }
  expect(f.clipped, `${where}: clipped text`).toEqual([]);
  // 3. Header controls fully on screen with room to spare (at least 8 px from each
  //    edge: fonts render a little wider on some phones and browsers), not overlapping.
  for (const c of f.controls) {
    expect(c.box!.left, `${where}: header "${c.name}" left`).toBeGreaterThanOrEqual(8);
    expect(c.box!.right, `${where}: header "${c.name}" right`).toBeLessThanOrEqual(f.vw - 8);
  }
  for (let i = 0; i < f.controls.length; i++) {
    for (let j = i + 1; j < f.controls.length; j++) {
      const a = f.controls[i].box!, b = f.controls[j].box!;
      const overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      expect(overlap, `${where}: header "${f.controls[i].name}" overlaps "${f.controls[j].name}"`).toBe(false);
    }
  }
  // 4. No sideways scroll.
  expect(f.scrollWidth, `${where}: sideways scroll`).toBeLessThanOrEqual(f.vw);
  // 5. Text contrast against every colour of the hero background (WCAG 1.4.3).
  // One colour, the logo blue #2563eb, with no gradient or glow (owner, 25 Dec 2026).
  expect(f.stops, `${where}: the hero is one colour`).toBe(1);
  // (The token is hsl(221 83% 53%), so a channel can round one unit away from #2563eb.)
  [37, 99, 235, 1].forEach((v, i) => expect(Math.abs(f.heroColour[i] - v), `${where}: the hero is the logo blue`).toBeLessThanOrEqual(1));
  for (const c of f.contrast) expect(c.worst, `${where}: ${c.key} contrast`).toBeGreaterThanOrEqual(c.needed);
  expect(f.startEdge, `${where}: Start free edge against the hero`).toBeGreaterThanOrEqual(3);
}

/** The element at a button's centre is the button itself (nothing covers it). */
async function notCovered(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  }, selector);
}

for (const [name, profile] of Object.entries(PROFILES)) {
  test(`landing hero on ${name}: fits one screen, works in both themes and languages`, async ({ browser }, testInfo) => {
    test.setTimeout(90_000);
    for (const theme of ['light', 'dark'] as const) {
      const context = await browser.newContext(contextOptions(profile));
      const page = await context.newPage();
      await openLanding(page, theme);

      // Nothing covers the page on a first visit, even with the guide flag on.
      await expect(page.getByTestId('page-guide-backdrop')).toHaveCount(0);
      // Every hero and header control: nothing on top of it (no guide backdrop, no
      // floating button, no notice).
      await page.waitForTimeout(1200); // let deferred widgets (assistant, guide launcher) mount
      for (const sel of [
        '[data-testid="hero-start"]',
        '[data-testid="landing-hero"] [data-page-guide="landing-demo-btn"]',
        '[data-page-guide="landing-guest"]',
        '[data-testid="landing-theme-toggle"]',
        '[data-testid="landing-language-toggle"]',
        '[data-page-guide="landing-signin"]',
      ]) {
        expect(await notCovered(page, sel), `${name} ${theme}: ${sel} is not covered`).toBe(true);
      }

      const en = await measure(page);
      assertFits(en, `${name} ${theme} EN`);
      await page.screenshot({ path: testInfo.outputPath(`${name}-${theme}-en.png`.replace(/[^\w.-]+/g, '_')) });

      // Amharic: the language really switches (page language and button label) and the
      // hero still fits. (The hero words themselves are not translated yet: F-062.)
      const language = page.getByTestId('landing-language-toggle');
      await expect(language).toHaveText('EN');
      await language.click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'am');
      await expect(language).toHaveText('አማ');
      assertFits(await measure(page), `${name} ${theme} AM`);
      await language.click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(language).toHaveText('EN');

      // The theme toggle keeps the logo-blue hero and header and the white "Try it free" the same
      // (owner, 25 Dec 2026: one colour, the logo blue, in both themes).
      await page.getByTestId('landing-theme-toggle').click();
      const other = theme === 'light' ? 'dark' : 'light';
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${other}\\b`));
      // Buttons ease their colour for 150 ms: wait until it has settled.
      await page.waitForTimeout(300);
      const toggled = await measure(page);
      expect(toggled.heroBackground, `${name}: hero background stays the same`).toBe(en.heroBackground);
      expect(toggled.headlineColor, `${name}: headline colour stays the same`).toBe(en.headlineColor);
      // The header is the footer's colour in each theme (owner, 25 Dec 2026).
      expect(toggled.headerBg, `${name}: header matches the footer`).toBe(toggled.footerBg);
      expect(en.headerBg, `${name}: header matches the footer`).toBe(en.footerBg);
      expect(toggled.startFreeBg, `${name}: hero Try it free stays white`).toBe(en.startFreeBg);
      expect(toggled.headerStartBg, `${name}: header Try it free stays white`).toBe(en.headerStartBg);
      assertFits(toggled, `${name} ${other} after toggle`);
      await page.getByTestId('landing-theme-toggle').click();
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
      // Let "Start free" finish easing back to this theme's colour, or axe samples it mid-way.
      await expect.poll(async () => (await measure(page)).startFreeBg, { message: `${name}: hero Start free is back to the ${theme} colour` }).toBe(en.startFreeBg);
      await page.waitForTimeout(300);

      // Accessibility of the header and hero in this theme.
      await page.addScriptTag({ path: AXE });
      const violations = await page.evaluate(async () => {
        // @ts-expect-error axe is injected above
        const result = await window.axe.run(['header', '[data-testid="landing-hero"]'], {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        });
        return result.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      });
      expect(violations, `${name} ${theme}: axe`).toEqual([]);

      // "Start free" in the hero opens sign-up.
      await page.getByTestId('hero-start').click();
      await expect(page).toHaveURL(/\/register$/);
      await context.close();
    }

    // Worst case: web fonts blocked, so text uses the wider system fallback font (as a
    // phone shows while fonts load, or when they fail). Everything must still fit.
    const fallback = await browser.newContext(contextOptions(profile));
    const fallbackPage = await fallback.newPage();
    await fallbackPage.route(/\.(woff2?|ttf|otf)(\?|$)/, (route) => route.abort());
    await openLanding(fallbackPage, 'light');
    assertFits(await measure(fallbackPage), `${name} fallback fonts`);
    await fallback.close();
  });
}

test('the globe turns slowly, with signals on its lines, and has no play/pause button', async ({ browser }) => {
  const context = await browser.newContext(contextOptions({ viewport: { width: 1366, height: 768 } }));
  const page = await context.newPage();
  await openLanding(page, 'light');
  const logo = page.getByTestId('globe-logo');
  const lon = async () => Number(await logo.getAttribute('data-lon'));
  await expect(logo).toHaveAttribute('data-spinning', 'true');
  await page.waitForTimeout(4000);
  // Still turning after 4 s, and slowly: an eased 720° over 60 s starts gently.
  await expect(logo).toHaveAttribute('data-spinning', 'true');
  const turned = -20 - (await lon());
  expect(turned, 'turned in the first 4 s').toBeGreaterThan(0.5);
  expect(turned, 'turned in the first 4 s').toBeLessThan(30);
  const later = await lon();
  await page.waitForTimeout(1000);
  expect(await lon(), 'keeps turning').toBeLessThan(later);
  // Signals run on the network lines while it turns.
  await expect(page.locator('[data-testid="globe-signals"] path')).toHaveCount(20);
  const state = await page.locator('[data-testid="globe-signals"] path').first().evaluate((el) => getComputedStyle(el).animationPlayState);
  expect(state).toBe('running');
  // A logo, not a player: no buttons inside it.
  await expect(logo.locator('button')).toHaveCount(0);
  await context.close();
});

test('with reduced motion the globe never turns and shows no signals', async ({ browser }) => {
  const context = await browser.newContext(contextOptions({ viewport: { width: 390, height: 664 } }, { reducedMotion: 'reduce' }));
  const page = await context.newPage();
  await openLanding(page, 'dark');
  const logo = page.getByTestId('globe-logo');
  for (let i = 0; i < 4; i++) {
    await expect(logo).toHaveAttribute('data-spinning', 'false');
    await expect(logo).toHaveAttribute('data-lon', '-20');
    await page.waitForTimeout(300);
  }
  await expect(page.getByTestId('globe-signals')).toHaveCount(0);
  await context.close();
});

test('the logo grows with the screen width', async ({ browser }) => {
  const widths: number[] = [];
  for (const viewport of [{ width: 320, height: 568 }, { width: 768, height: 1024 }, { width: 1920, height: 1080 }]) {
    const context = await browser.newContext(contextOptions({ viewport }));
    const page = await context.newPage();
    await openLanding(page, 'dark');
    widths.push((await page.getByTestId('globe-logo').boundingBox())!.width);
    await context.close();
  }
  // Smaller since the landing review of 2026-12-24, so the headline leads: 48 px on a small
  // phone, 72 px on a tablet, at most 112 px on a wide screen.
  expect(widths[0]).toBeGreaterThanOrEqual(47.5);
  expect(widths[1]).toBeGreaterThan(widths[0] * 1.4);
  expect(widths[2]).toBeGreaterThanOrEqual(widths[1]);
  expect(widths[2]).toBeLessThanOrEqual(112.5);
});

test('the page guide can be opened on request and closed by clicking outside it', async ({ browser }) => {
  const context = await browser.newContext(contextOptions({ viewport: { width: 1366, height: 768 } }));
  const page = await context.newPage();
  await openLanding(page, 'light');
  const backdrop = page.getByTestId('page-guide-backdrop');
  // The guide is loaded lazily after the page shows (next/dynamic, ssr:false), so an
  // event sent too early has no listener yet (WebKit CI, #279). Send it until it opens.
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('nodbusiness:open-page-guide')));
    await expect(backdrop).toHaveCount(1, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  // The first step points at the fixed header, so the page must not scroll away under it.
  await expect(page.locator('#page-guide-mask rect')).toHaveCount(2);
  await page.waitForTimeout(700); // longer than a smooth scroll needs to show
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await backdrop.click({ position: { x: 5, y: 300 } });
  await expect(backdrop).toHaveCount(0);
  expect(await notCovered(page, '[data-testid="hero-start"]')).toBe(true);
  await context.close();
});

test('the floating guide and assistant buttons stay out of the hero and appear below it', async ({ browser }) => {
  for (const profile of [devices['Galaxy S9+'], devices['iPhone SE'], { viewport: { width: 1366, height: 768 } }]) {
    const context = await browser.newContext(contextOptions(profile));
    const page = await context.newPage();
    await openLanding(page, 'light');
    await page.waitForTimeout(1200);
    // The two floating, draggable buttons (Page guide and AI assistant). The guide's own
    // screen-reader button stays available everywhere and covers nothing.
    const floating = page.locator('button[title$="(drag to move)"]');
    await expect(floating).toHaveCount(0);
    await expect(page.locator('button.sr-only[aria-label="Page guide"]')).toHaveCount(1);
    // Past the hero, both are there to use.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await expect(floating).toHaveCount(2);
    await expect(floating.first()).toBeVisible();
    await expect(floating.last()).toBeVisible();
    // Back at the top they step aside again.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(floating).toHaveCount(0);
    await context.close();
  }
});

// Decision 2026-12-29, "On phones the landing page's floating buttons tuck aside while you scroll down".
test('on phones the floating buttons cover no text or control while the visitor scrolls down', async ({ browser }) => {
  for (const profile of ['Small phone 320×568', 'iPhone 14']) {
    const context = await browser.newContext(contextOptions(PROFILES[profile]));
    const page = await context.newPage();
    await openLanding(page, 'light');
    await page.waitForTimeout(1200);
    const floating = page.locator('[data-floating-launcher]');
    const tucked = page.locator('[data-floating-launcher][data-tucked]');
    // The page scrolls smoothly; instant jumps make each position exact.
    // They come into view whole, then tuck as the reading goes on.
    await page.evaluate(() => window.scrollTo({
      top: document.querySelector('[data-testid="landing-hero"]')!.getBoundingClientRect().bottom + window.scrollY - 80, behavior: 'instant',
    }));
    await expect(floating).toHaveCount(2);
    await expect(tucked).toHaveCount(0);
    await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }));
    await expect(tucked).toHaveCount(2);
    await page.waitForTimeout(400); // the 200 ms slide

    const covered = await page.evaluate(async () => {
      const found: string[] = [];
      const width = document.documentElement.clientWidth;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      for (let y = window.scrollY; y <= end; y += 120) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const buttons = [...document.querySelectorAll('[data-floating-launcher]')].map((b) => b.getBoundingClientRect());
        if (buttons.length !== 2) found.push(`${buttons.length} buttons at ${y}`);
        for (const b of buttons) if (width - b.left < 16 || width - b.left > 20) found.push(`${width - b.left}px showing at ${y}`);
        const hits = (r: DOMRect) => buttons.some((b) => Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1);
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement!;
          if (!node.textContent!.trim() || parent.closest('[data-floating-launcher], header, script, style, .sr-only')) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          if ([...range.getClientRects()].some(hits)) found.push(`text "${node.textContent!.trim().slice(0, 30)}" at ${y}`);
        }
        for (const el of document.querySelectorAll('main a, main button, footer a, footer button, summary')) {
          if (!el.closest('[data-floating-launcher]') && hits(el.getBoundingClientRect())) found.push(`control "${el.textContent!.trim().slice(0, 30)}" at ${y}`);
        }
      }
      if (document.documentElement.scrollWidth > width) found.push('sideways scroll');
      return found;
    });
    expect(covered, profile).toEqual([]);

    // A tap on the edge, a little beside it even, brings both back whole; the next tap opens the chat.
    await expect(tucked).toHaveCount(2);
    const box = (await page.getByRole('button', { name: 'AI Assistant' }).boundingBox())!;
    await page.touchscreen.tap(box.x - 3, box.y + box.height / 2);
    await expect(tucked).toHaveCount(0);
    await expect(page.locator('#ai-assistant-panel')).toHaveCount(0);
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'AI Assistant' }).tap();
    await expect(page.locator('#ai-assistant-panel')).toBeVisible();
    await page.getByRole('button', { name: 'AI Assistant' }).tap();
    await page.evaluate(() => window.scrollBy({ top: -600, behavior: 'instant' }));
    await expect(tucked).toHaveCount(0);
    await context.close();
  }
});

// The cursor after the hero's line leaves after 3.8 s. Where the text filled its line, the cursor had a line
// of its own, so the whole page jumped up when it left, and the floating buttons came out (30 Dec 2026).
test("the hero keeps its height when the line's cursor goes, and the cursor stays in its text's box, at every phone width", async ({ browser }) => {
  const context = await browser.newContext(contextOptions(PROFILES['iPhone 14']));
  const page = await context.newPage();
  // Keep the cursor for the whole measurement.
  await page.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => (ms === 3800 ? 0 : real(fn, ms, ...rest))) as typeof window.setTimeout;
  });
  await openLanding(page, 'light');
  await expect(page.locator('[data-testid="hero-type"] > span[aria-hidden]').first()).toBeAttached();
  const jumps: string[] = [];
  for (let width = 320; width <= 430; width += 2) {
    await page.setViewportSize({ width, height: 664 });
    const [shown, gone, over] = await page.evaluate(() => {
      const line = [...document.querySelectorAll<HTMLElement>('[data-testid="hero-type"]')].find((el) => el.getClientRects().length > 0)!;
      const cursor = line.querySelector<HTMLElement>('span[aria-hidden]')!;
      const height = () => document.querySelector('[data-testid="landing-hero"]')!.getBoundingClientRect().height;
      const before = height();
      const box = line.parentElement!;
      const outside = box.scrollWidth - box.clientWidth;
      cursor.style.display = 'none';
      const after = height();
      cursor.style.display = '';
      return [before, after, outside];
    });
    if (Math.abs(shown - gone) > 0.5) jumps.push(`${shown - gone}px at ${width}`);
    if (over > 0) jumps.push(`cursor ${over}px outside at ${width}`);
  }
  expect(jumps).toEqual([]);
  await context.close();
});

// The video slider (decision 2026-12-22): on a tall phone and on a laptop, the arrows step
// through the four videos in order (by keyboard, keeping focus at the end), each arrow is
// active only where there is a video in its direction, the title follows, the phone plays that
// video's preview, and the title opens the full video. On the phone a swipe does the same and
// a page scroll that starts on the phone does not.
for (const [label, profile, id] of [
  ['iPhone 14', PROFILES['iPhone 14'], 'hero'],
  ['Laptop 1366×768', PROFILES['Laptop 1366×768'], 'desk'],
] as const) {
  test(`the video slider on ${label}: arrows, titles, previews and the full video`, async ({ browser }) => {
    const context = await browser.newContext(contextOptions(profile));
    const page = await context.newPage();
    await openLanding(page, 'light');
    const slider = page.getByTestId(id === 'hero' ? 'hero-shot' : 'desk-slider');
    const prev = page.getByTestId(`${id}-prev`);
    const next = page.getByTestId(`${id}-next`);
    await slider.scrollIntoViewIfNeeded();
    const steps = [
      ['Watch how it works', 'start'],
      ['For business owners', 'owner'],
      ['For customers', 'customer'],
      ['Selling tools', 'selling'],
    ] as const;
    for (const [n, [title, preview]] of steps.entries()) {
      await expect(slider.getByRole('group')).toHaveAttribute('aria-label', `Video ${n + 1} of 4`);
      await expect(slider.getByRole('button', { name: title })).toBeVisible();
      // aria-disabled, not disabled, so a focused arrow keeps focus at the ends.
      await expect(prev).toHaveAttribute('aria-disabled', String(n === 0));
      await expect(next).toHaveAttribute('aria-disabled', String(n === 3));
      await expect(slider.locator('video')).toHaveAttribute('poster', new RegExp(`/promo/hero-${preview}-`));
      // Step with the keyboard: focus stays on ▶, even once it becomes unavailable.
      if (n < 3) {
        await next.focus();
        await page.keyboard.press('Enter');
      }
    }
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(slider.getByRole('group')).toHaveAttribute('aria-label', 'Video 4 of 4');
    // No length is shown anywhere on the page.
    expect(await page.locator('main').innerText()).not.toMatch(/\d+\s*min\b/);
    if (id === 'hero') {
      // A swipe to the right goes back one video.
      const box = (await slider.getByRole('group').boundingBox())!;
      const y = box.y + box.height / 2;
      await page.evaluate(({ x1, x2, y }) => {
        // Safari's engine has no Touch constructor, so the touch lists are set on a plain event;
        // the slider reads only touches[0].clientX and changedTouches[0].clientX.
        const el = document.querySelector('[data-testid="hero-shot"] [role="group"]')!;
        const send = (type: string, touches: object[], changed: object[]) => {
          const ev = new Event(type, { bubbles: true, cancelable: true });
          Object.defineProperty(ev, 'touches', { value: touches });
          Object.defineProperty(ev, 'changedTouches', { value: changed });
          el.dispatchEvent(ev);
        };
        const touch = (x: number, dy = 0) => ({ identifier: 1, target: el, clientX: x, clientY: y + dy });
        // A diagonal scroll (more up than sideways) first: it must not change the video.
        send('touchstart', [touch(x1)], [touch(x1)]);
        send('touchend', [], [touch(x1 + 60, -150)]);
        send('touchstart', [touch(x1)], [touch(x1)]);
        send('touchend', [], [touch(x2)]);
      }, { x1: box.x + 40, x2: box.x + box.width - 40, y });
      await expect(slider.getByRole('group')).toHaveAttribute('aria-label', 'Video 3 of 4');
    }
    // The title opens the full video in the player.
    await slider.getByRole('button', { name: id === 'hero' ? 'For customers' : 'Selling tools' }).click();
    await expect(page.getByTestId('promo-guide-video')).toBeVisible();
    await context.close();
  });
}

test('no landing content is wider than the screen, hidden or cut off (WCAG 1.4.10)', async ({ browser }) => {
  // The page clips sideways overflow, so a too-wide card never makes the page scroll: it is
  // cut off instead (the stacked demo cards of 24 Dec 2026 were 77 px too wide at 320 px).
  for (const width of [320, 412, 768]) {
    const context = await browser.newContext(contextOptions({ viewport: { width, height: 800 } }));
    const page = await context.newPage();
    await page.goto('/landing', { waitUntil: 'networkidle' });
    const wide = await page.evaluate((vw) => [...document.querySelectorAll('main li, main details, main article')]
      .map((el) => ({ el: (el.textContent ?? '').trim().slice(0, 40), right: el.getBoundingClientRect().right }))
      .filter((r) => r.right > vw + 0.5), width);
    expect(wide, `${width} px: items past the right edge`).toEqual([]);
    await context.close();
  }
});
