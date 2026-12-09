/**
 * lib/sentry.ts — Optional Sentry error tracking
 *
 * Set SENTRY_DSN in .env to enable.
 * Falls back silently when not configured.
 *
 * Usage:
 *   // At TOP of index.ts (before ANY other imports):
 *   import { initSentryCore } from './lib/sentry';
 *   initSentryCore();
 *
 *   // After creating express app:
 *   import { attachSentryToApp } from './lib/sentry';
 *   attachSentryToApp(app);
 */
import type { Application, RequestHandler, ErrorRequestHandler } from 'express';
import logger from './logger';
import { scrubSentryBreadcrumb, scrubSentryEvent, scrubSentrySpan } from './redact';

let _sentryInitialized = false;

/**
 * Privacy options applied to every Sentry event (audit F-015): no default
 * PII, and guest order tokens, signed-link signatures, cookies and auth
 * headers are removed from URLs, headers and breadcrumbs before sending.
 */
export const sentryPrivacyOptions = {
  sendDefaultPii: false,
  beforeSend: <T extends Record<string, unknown>>(event: T): T => scrubSentryEvent(event),
  // Sentry 11 streams spans (traceLifecycle 'stream', its default) and ignores
  // beforeSendTransaction; span names and URL attributes are scrubbed here.
  beforeSendSpan: <T extends Record<string, unknown>>(span: T): T => scrubSentrySpan(span),
  beforeBreadcrumb: <T extends Record<string, unknown>>(crumb: T): T => scrubSentryBreadcrumb(crumb),
};

/**
 * The Sentry release: the deployed commit (Render sets RENDER_GIT_COMMIT), so
 * an error or regression points at one deploy (audit NB-196). Local and CI
 * runs without it fall back to the package version.
 */
export function sentryRelease(env: NodeJS.ProcessEnv = process.env): string {
  const commit = (env.RENDER_GIT_COMMIT ?? '').trim();
  if (commit) return commit;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return `nodbusiness-backend@${(require('../package.json') as { version: string }).version}`;
}

export function initSentryCore(): void {
  if (_sentryInitialized) return;
  if (!process.env.SENTRY_DSN) {
    logger.debug('Sentry not configured — skipping (add SENTRY_DSN to enable)');
    _sentryInitialized = true;
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
    const Sentry = require('@sentry/node') as any;

    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV ?? 'development',
      release: sentryRelease(),
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0,
      ignoreErrors: ['TokenExpiredError', 'JsonWebTokenError', 'NotFoundError'],
      ...sentryPrivacyOptions,
    });

    _sentryInitialized = true;
    logger.info('Sentry core initialized');
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Failed to initialise Sentry core');
  }
}

export function attachSentryToApp(app: Application): void {
  if (!process.env.SENTRY_DSN) return;
  if (!_sentryInitialized) initSentryCore();

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
    const Sentry = require('@sentry/node') as any;

    // @sentry/node v7 uses Handlers; v8+ uses different APIs — try both
    if (Sentry.Handlers?.requestHandler) {
      app.use(Sentry.Handlers.requestHandler() as RequestHandler);
    } else if (typeof Sentry.setupExpressErrorHandler === 'function') {
      Sentry.setupExpressErrorHandler(app);
    }
    // Most routes catch their own errors and answer 500 without calling
    // next(err), so the Express error handler never sees them. Report every
    // 5xx response so outages (for example AI provider failures) show up.
    app.use(reportServerErrorResponses(Sentry));
    logger.info('Sentry attached to Express app');
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Failed to attach Sentry to app');
  }
}

/** The parts of the Sentry SDK the 5xx reporters use (typed, no `any`). */
interface SentryScopeLike {
  setTag(key: string, value: string): void;
  setFingerprint(fingerprint: string[]): void;
}
interface SentryLike {
  withScope(callback: (scope: SentryScopeLike) => void): void;
  captureMessage(message: string, level?: 'error' | 'warning' | 'info'): unknown;
  captureException(error: unknown): unknown;
}

/**
 * Middleware: when a response finishes with status >= 500, send a Sentry
 * message tagged with the route and request id. Exceptions already sent with
 * captureServerError for the same request are not sent twice.
 */
export function reportServerErrorResponses(Sentry: SentryLike): RequestHandler {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode < 500 || (res.locals as Record<string, unknown>).sentryCaptured) return;
      try {
        const route = `${req.method} ${req.baseUrl ?? ''}${req.route?.path ?? req.path}`;
        Sentry.withScope((scope) => {
          scope.setTag('route', route);
          scope.setTag('status_code', String(res.statusCode));
          const requestId = (req as unknown as { requestId?: string }).requestId;
          if (requestId) scope.setTag('request_id', requestId);
          scope.setFingerprint(['server-error-response', route, String(res.statusCode)]);
          Sentry.captureMessage(`${res.statusCode} on ${route}`, 'error');
        });
      } catch { /* never let reporting break a response */ }
    });
    next();
  };
}

/**
 * Report a handled exception (one a route catches and turns into a 5xx) with
 * its real error. Safe to call when Sentry is not configured.
 */
export function captureServerError(err: unknown, res?: { locals: Record<string, unknown> }, tags: Record<string, string> = {}): void {
  if (!process.env.SENTRY_DSN) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional dependency, loaded lazily
    const Sentry = require('@sentry/node') as SentryLike;
    Sentry.withScope((scope) => {
      for (const [key, value] of Object.entries(tags)) scope.setTag(key, value);
      Sentry.captureException(err instanceof Error ? err : new Error(String(err)));
    });
    if (res) res.locals.sentryCaptured = true;
  } catch { /* Sentry missing or misconfigured: logging already happened */ }
}

export function getSentryErrorHandler(): ErrorRequestHandler | null {
  if (!process.env.SENTRY_DSN) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
    const Sentry = require('@sentry/node') as any;
    if (Sentry.Handlers?.errorHandler) return Sentry.Handlers.errorHandler() as ErrorRequestHandler;
    return null;
  } catch {
    return null;
  }
}

module.exports = { initSentryCore, sentryRelease, attachSentryToApp, getSentryErrorHandler, sentryPrivacyOptions, reportServerErrorResponses, captureServerError };