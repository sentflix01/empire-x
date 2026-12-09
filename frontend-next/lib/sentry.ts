/**
 * sentry.ts — shared Sentry settings for the browser, Node.js and edge runtimes (TD-011).
 *
 * Sentry starts in instrumentation-client.ts (browser) and instrumentation.ts
 * (server and edge). Nothing is sent unless a DSN is set, so development and
 * CI stay silent. Session Replay is deliberately off: it records what people
 * see and type, and its uploads cost data on slow mobile networks.
 *
 * In the browser the SDK (about 45 KB gzipped) is not part of the page's own
 * script: startClientSentry() loads it after the page has loaded, or at once
 * when an error has to be reported. Without a DSN it is never downloaded.
 */
import { scrubSentryBreadcrumb, scrubSentryEvent, scrubSentrySpan } from './redact';

type Loose = Record<string, unknown>;

/**
 * Privacy options for every event (audit F-015): no default PII, and guest
 * order tokens and signed-link signatures are removed from URLs.
 */
// Sentry's event types have no index signature, so they pass through the
// plain-object scrubbers (lib/redact.ts) by cast; the shape is unchanged.
export const sentryPrivacyOptions = {
  sendDefaultPii: false,
  // The SDK collects some of this by default even with sendDefaultPii off:
  // userInfo puts the visitor's IP address on sessions and events, and server
  // events can carry cookies, request/response bodies (passwords, addresses)
  // and local variable values. Headers keep only what helps debugging.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ['user-agent', 'referer', 'accept-language', 'content-type'] }, response: false },
    httpBodies: [],
    stackFrameVariables: false,
    graphQL: { document: false, variables: false },
    databaseQueryData: false,
  },
  beforeSend: <E,>(event: E): E => scrubSentryEvent(event as unknown as Loose) as unknown as E,
  // Sentry 11 streams spans (traceLifecycle 'stream', its default) and ignores
  // beforeSendTransaction, warning in every console; spans are scrubbed here.
  beforeSendSpan: <S,>(span: S): S => scrubSentrySpan(span as unknown as Loose) as unknown as S,
  beforeBreadcrumb: <B,>(crumb: B): B => scrubSentryBreadcrumb(crumb as unknown as Loose) as unknown as B,
};

/** Share of page loads and requests traced for performance; errors are always sent. */
export function tracesSampleRate(raw: string | undefined, isProd: boolean): number {
  const n = raw === undefined || raw.trim() === '' ? NaN : Number(raw);
  if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
  return isProd ? 0.1 : 0;
}

export interface SentryEnv {
  dsn?: string;
  environment?: string;
  tracesSampleRate?: string;
  nodeEnv?: string;
  /** Deployed commit SHA (Vercel); ties events to one deploy (audit NB-196). */
  release?: string;
}

/**
 * The DSN as Sentry expects it (`https://<key>@<host>/<project id>`), or
 * undefined. Hosting dashboards often keep the quotes pasted from an .env file;
 * those are removed. Anything else that is not a DSN turns error tracking off
 * instead of making the SDK print "Invalid Sentry Dsn" in every visitor's console.
 */
export function normalizeDsn(raw: string | undefined): string | undefined {
  const value = raw?.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const projectId = url.pathname.split('/').filter(Boolean).pop();
    if (!/^https?:$/.test(url.protocol) || !url.username || !url.hostname || !projectId || !/^\d+$/.test(projectId)) {
      return undefined;
    }
    return value;
  } catch {
    return undefined;
  }
}

/** Options for Sentry.init in any runtime. Returns enabled: false without a valid DSN. */
export function sentryOptions(env: SentryEnv) {
  const dsn = normalizeDsn(env.dsn);
  const isProd = env.nodeEnv === 'production';
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: env.environment?.trim() || env.nodeEnv || 'development',
    tracesSampleRate: tracesSampleRate(env.tracesSampleRate, isProd),
    // Without a commit SHA the SDK keeps the release the build plugin injected, if any.
    ...(env.release?.trim() ? { release: env.release.trim() } : {}),
    ...sentryPrivacyOptions,
  };
}

/**
 * Browser settings. NEXT_PUBLIC_* values are inlined at build time, so they are
 * read here by their literal names.
 */
export function clientSentryOptions() {
  return sentryOptions({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    tracesSampleRate: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
    nodeEnv: process.env.NODE_ENV,
    // Vercel exposes the commit to the browser bundle under the NEXT_PUBLIC_ name.
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  });
}

/** Server and edge settings. SENTRY_DSN may point at a separate project. */
export function serverSentryOptions() {
  return sentryOptions({
    dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.VERCEL_ENV,
    tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE ?? process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
    nodeEnv: process.env.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  });
}

type SentrySdk = typeof import('@sentry/nextjs');
let clientSdk: Promise<SentrySdk | null> | null = null;

/**
 * Load and start the browser SDK once. Resolves to null without a DSN, on the
 * server, or when the script cannot be loaded (error tracking must never break
 * the page).
 */
export function startClientSentry(): Promise<SentrySdk | null> {
  if (clientSdk) return clientSdk;
  const options = clientSentryOptions();
  if (typeof window === 'undefined' || !options.enabled) return Promise.resolve(null);
  clientSdk = import('@sentry/nextjs')
    .then((sdk) => {
      sdk.init(options);
      return sdk;
    })
    .catch((err: unknown) => {
      console.error('Sentry failed to load', err);
      return null;
    });
  return clientSdk;
}

/** Report a caught error from the browser. Logs to the console when Sentry is not enabled. */
export function captureError(err: unknown, context?: Record<string, unknown>): void {
  void startClientSentry().then((sdk) => {
    if (sdk) sdk.captureException(err, context ? { extra: context } : undefined);
    else console.error(err, context);
  });
}

/** Only the user id is sent; email and other contact details stay out of error tracking. */
export function setSentryUser(user: { id: string } | null): void {
  void startClientSentry().then((sdk) => sdk?.setUser(user ? { id: user.id } : null));
}

/** Test hook: forget the loaded SDK. */
export function _resetClientSentry(): void {
  clientSdk = null;
}
