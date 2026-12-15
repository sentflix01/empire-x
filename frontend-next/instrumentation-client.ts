/**
 * Browser error tracking (TD-011). Sends nothing without NEXT_PUBLIC_SENTRY_DSN.
 *
 * The Sentry SDK is loaded when the browser is idle after the page has loaded,
 * so it never delays the first paint on slow networks. Errors that happen
 * before then are kept here and sent once it starts.
 */
import { clientSentryOptions, startClientSentry } from './lib/sentry';

if (clientSentryOptions().enabled) {
  const early: unknown[] = [];
  const onError = (event: ErrorEvent) => { early.push(event.error ?? event.message); };
  const onRejection = (event: PromiseRejectionEvent) => { early.push(event.reason); };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  const start = () => {
    void startClientSentry().then((sdk) => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      // Sentry's own handlers take over from here; send what came before.
      if (sdk) for (const err of early.splice(0, 20)) sdk.captureException(err);
    });
  };
  const whenIdle = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 5000 });
    else setTimeout(start, 2000);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}
