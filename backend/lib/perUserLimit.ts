/**
 * lib/perUserLimit.ts — limits per signed-in person for actions that create
 * content or notify someone else (audit NB-092).
 *
 * Posting, commenting, reacting and following had only the global limit of
 * 500 requests per 15 minutes per network, so one account could post hundreds
 * of times a minute, or notify one person hundreds of times. Each limiter
 * counts per account (`user:<id>`), shares its counts through Redis when it is
 * configured (buildRateLimitStore, kind 'sensitive'), and answers 429
 * `{ error: 'rate_limited', message }` with standard RateLimit headers.
 *
 * The numbers (DECISIONS.md, 2026-12-20, per-person limits) are generous for a
 * person and a busy business, and stop scripts.
 */
import rateLimit from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import { buildRateLimitStore } from './rateLimitStore';

const HOUR = 60 * 60 * 1000;

export const PER_USER_LIMITS = {
  posts: { limit: 30, windowMs: HOUR, message: 'You’re posting too often. Try again in a little while.' },
  comments: { limit: 60, windowMs: HOUR, message: 'You’re commenting too often. Try again in a little while.' },
  reactions: { limit: 300, windowMs: HOUR, message: 'You’re reacting too often. Try again in a little while.' },
  follows: { limit: 60, windowMs: HOUR, message: 'You’re following and unfollowing too often. Try again in a little while.' },
} as const;

export type PerUserAction = keyof typeof PER_USER_LIMITS;

/**
 * Unit tests run without limits (many requests from one test user); a test
 * that checks a limit sets PER_USER_LIMITS_IN_TESTS=1.
 */
function skipInTests(): boolean {
  return process.env.NODE_ENV === 'test' && process.env.PER_USER_LIMITS_IN_TESTS !== '1';
}

/** One limiter per action; mount after requireAuth. */
export function perUserLimit(action: PerUserAction): RequestHandler {
  const { limit, windowMs, message } = PER_USER_LIMITS[action];
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildRateLimitStore(`rl:user:${action}:`, 'sensitive'),
    skip: skipInTests,
    keyGenerator: (req: Request) => `user:${req.user?.id ?? 'anon'}`,
    message: { error: 'rate_limited', message },
  });
}
