import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { e2eTargetProblem } from './e2e/target-guard';
import { toursSeenStorageState } from './e2e/tours-seen';

/**
 * Playwright E2E — TD-003 (critical user flows)
 *
 * CI runs the chromium project on every pull request (ci.yml, job "e2e";
 * audit F-032) and fails when a test skips (e2e/check-no-skips.mjs).
 *
 * Full-stack local run:
 *   backend/.env must exist with a LOCAL DATABASE_URL, and the DB seeded:
 *     cd ../backend && npm run migrate && ALLOW_E2E_SEED=1 npm run seed:e2e
 *   Start the backend with CHAPA_SECRET_KEY=SANDBOX for the plan-payment spec, and
 *   build the frontend with a well-formed NEXT_PUBLIC_GOOGLE_CLIENT_ID for the
 *   Google button specs (they skip without one). Serve the frontend on the port in
 *   the backend's FRONTEND_URL (3002): other origins are refused by CORS.
 *   Then: npm run test:e2e   (from frontend-next/)
 *
 * The specs write data. e2e/target-guard.ts refuses to start when the backend
 * URL or its DATABASE_URL points anywhere but this machine (audit DATA-03).
 *
 * The two web servers below reuse already-running instances locally
 * (reuseExistingServer) so you can keep `npm run dev` sessions up.
 *
 * Two-person messaging (e2e/messaging.spec.ts, phone/iPhone/tablet/desktop):
 *   ALLOW_E2E_SEED=1 E2E_MESSAGING_PASSWORD=<16+ chars> npx playwright test --project='messaging-*'
 *   The spec reseeds its three accounts before each device run (db/seed-e2e-messaging.js).
 */

// Checked when the config loads, before Playwright starts any web server: a
// backend started against a hosted database would already run its jobs there.
const targetProblem = e2eTargetProblem();
if (targetProblem) throw new Error(`E2E refused: ${targetProblem}`);

const BACKEND_URL = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
const FRONTEND_URL = process.env.E2E_FRONTEND_URL ?? 'http://localhost:3002';
const FRONTEND_PORT = new URL(FRONTEND_URL).port || '3002';
// An installed Chrome instead of Playwright's Chromium (Chromium projects only; WebKit can't use it).
const chrome = process.env.E2E_CHROME_PATH ? { launchOptions: { executablePath: process.env.E2E_CHROME_PATH } } : {};

/** Studio's browser tests that also run in Safari's engine. */
const STUDIO_SPECS = /studio-(preview-editing|website-history)\.spec\.ts/;

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 15_000 }, // generous — dev-mode lazy compilation on first hit
  fullyParallel: false, // shared DB state — keep runs deterministic
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: FRONTEND_URL,
    // Every guided tour counts as seen, so specs do not depend on whether tours
    // open for new visitors (F-031). A spec testing tours clears this itself.
    storageState: toursSeenStorageState(FRONTEND_URL),
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...chrome },
      // The two-person messaging suite and the landing-hero device matrix have
      // their own projects below (CI runs them as separate, parallel jobs).
      testIgnore: [/messaging\.spec\.ts/, /landing-hero-fit\.spec\.ts/],
    },
    // Landing hero on every device profile (e2e/landing-hero-fit.spec.ts), in Chrome
    // and in Safari's engine, which every iPhone browser uses. CI installs WebKit.
    // One worker: the spec times the globe animation, which CPU contention would skew.
    { name: 'landing-chromium', testMatch: /landing-hero-fit\.spec\.ts/, use: { ...devices['Desktop Chrome'], ...chrome } },
    { name: 'landing-webkit', testMatch: /landing-hero-fit\.spec\.ts/, use: { ...devices['Desktop Safari'] } },
    // Editing on Studio's Live preview and its website history (STUDIO_SPECS) in Safari's
    // engine: the computer tests as Safari on a Mac, the @phone ones as an iPhone.
    // @chromium-only: touch sent through the Chrome DevTools Protocol. The speed guard
    // (studio-typing-speed.spec.ts) needs that protocol too, so it stays in Chromium.
    { name: 'studio-webkit', testMatch: STUDIO_SPECS, grepInvert: /@phone/, use: { ...devices['Desktop Safari'] } },
    { name: 'studio-iphone', testMatch: STUDIO_SPECS, grep: /@phone/, grepInvert: /@chromium-only/, use: { ...devices['iPhone 14'] } },
    // Messaging M7: the same two-person flows on a phone, an iPhone, a tablet
    // and a computer. Chromium projects use the installed Chrome when
    // E2E_CHROME_PATH is set; the Apple devices run on WebKit.
    { name: 'messaging-phone', testMatch: /messaging\.spec\.ts/, use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'messaging-iphone', testMatch: /messaging\.spec\.ts/, use: { ...devices['iPhone 14'] } },
    { name: 'messaging-tablet', testMatch: /messaging\.spec\.ts/, use: { ...devices['iPad Mini'] } },
    { name: 'messaging-desktop', testMatch: /messaging\.spec\.ts/, use: { ...devices['Desktop Chrome'], ...chrome } },
  ],
  webServer: [
    ...(process.env.E2E_SKIP_BACKEND === 'true' ? [] : [{
      command: 'npm run dev',
      cwd: path.resolve(__dirname, '../backend'),
      url: `${BACKEND_URL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    }]),
    // E2E_SKIP_FRONTEND: a frontend you started yourself (CI runs a production build).
    ...(process.env.E2E_SKIP_FRONTEND === 'true' ? [] : [{
      command: `npm run dev -- --port ${FRONTEND_PORT}`,
      url: FRONTEND_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    }]),
  ],
});
