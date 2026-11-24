import type { BrowserContext } from '@playwright/test';

/**
 * Specs that fake the API in the browser (page.route) open pages whose
 * product or site doesn't exist in the real API. proxy.ts would answer those
 * with a real 404 (QA D-06); this cookie tells an E2E server (started with
 * E2E_ALLOW_API_MOCKS=1) to skip that check. Production ignores it.
 */
export async function allowApiMocks(context: BrowserContext): Promise<void> {
  const url = process.env.E2E_FRONTEND_URL ?? 'http://localhost:3002';
  await context.addCookies([{ name: 'nb_e2e_api_mocks', value: '1', url }]);
}
