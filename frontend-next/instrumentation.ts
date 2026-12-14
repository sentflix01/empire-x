/**
 * Server and edge error tracking (TD-011). register() starts Sentry once per
 * server instance; onRequestError reports errors from Server Components,
 * route handlers, server actions and proxy.ts. Sends nothing without a DSN.
 */
import * as Sentry from '@sentry/nextjs';
import { serverSentryOptions } from './lib/sentry';

export function register(): void {
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init(serverSentryOptions());
  }
}

export const onRequestError = Sentry.captureRequestError;
