/**
 * middleware/requestId.ts — Request ID injection
 *
 * Accepts the caller's X-Request-ID only when it is 8 to 64 letters, digits,
 * underscores or hyphens (audit NB-054); anything else (too long, spaces,
 * newlines, markup) is replaced by a new UUID v4, so a client cannot inject
 * text into logs, Sentry tags or error_events.
 *
 * The id is set on req.requestId and on the request header (for code that
 * reads the header), echoed in the X-Request-ID response header for client
 * log correlation, and kept in the request context so every log line written
 * while handling the request carries it (lib/requestContext.ts, lib/logger.ts).
 */
import type { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { runWithRequestContext } from '../lib/requestContext';

export const REQUEST_ID_PATTERN = /^[\w-]{8,64}$/;

/** The inbound id when it has a safe shape, otherwise a new one. */
export function resolveRequestId(inbound: unknown): string {
  const value = Array.isArray(inbound) ? inbound[0] : inbound;
  return typeof value === 'string' && REQUEST_ID_PATTERN.test(value) ? value : uuidv4();
}

export default function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = resolveRequestId(req.headers['x-request-id']);
  req.requestId = id;
  req.headers['x-request-id'] = id;
  res.setHeader('X-Request-ID', id);
  runWithRequestContext({ requestId: id }, next);
}

module.exports = requestId;
module.exports.default = requestId;
module.exports.resolveRequestId = resolveRequestId;
module.exports.REQUEST_ID_PATTERN = REQUEST_ID_PATTERN;
