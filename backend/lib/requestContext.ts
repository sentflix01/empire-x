/**
 * lib/requestContext.ts — the current request's id, available anywhere in the
 * request's async call chain (audit NB-054).
 *
 * middleware/requestId.ts starts the context; lib/logger.ts adds the id to
 * every log line written while the request is handled, so application logs
 * (logger.error in routes, lib code, DB helpers) join up with the access log
 * and with the X-Request-ID the client saw. Same pattern as the database
 * context in db/pool.ts.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `callback` with this request context. */
export function runWithRequestContext<T>(context: RequestContext, callback: () => T): T {
  return storage.run(context, callback);
}

/** The id of the request being handled, or undefined outside a request (jobs, start-up). */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
