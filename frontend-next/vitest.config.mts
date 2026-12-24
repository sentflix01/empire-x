import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'node:url';

const configDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    pool: 'threads',
    maxWorkers: 2,
    setupFiles: ['./test/setup.ts'],
    passWithNoTests: true,
    // Playwright E2E lives in e2e/ and runs via `npm run test:e2e`, not vitest.
    exclude: ['**/node_modules/**', 'e2e/**', 'playwright.config.ts'],
    // NB-094: `npm run test:coverage` fails below these floors, 1 point
    // under the coverage measured on 2026-12-21 (statements 59.9, branches
    // 56.4, functions 55.5, lines 62.4). Raise them as tests land.
    coverage: {
      provider: 'v8',
      include: ['app', 'components', 'hooks', 'lib', 'store', 'utils', 'views'],
      exclude: ['**/*.test.{ts,tsx}', '**/*.d.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { statements: 58, branches: 55, functions: 54, lines: 61 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(configDir, '.'),
    },
  },
});
