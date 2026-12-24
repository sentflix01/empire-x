/**
 * AI requests per person per hour, the same on every plan: 30 texts and 50
 * chat messages. It keeps one person from using up the AI provider's quota.
 * Counts are shared through Redis when it is available; without Redis, or when
 * Redis fails, they are kept in this process's memory, so the limit never
 * switches off (audit NB-040).
 */
import type { Options } from 'express-rate-limit';
import { SharedRateLimitStore } from './rateLimitStore';

export type AiAction = 'generate' | 'chat';

const LIMITS: Record<AiAction, number> = {
  generate: parseInt(process.env.AI_GENERATE_LIMIT_PER_HOUR ?? '30', 10),
  chat: parseInt(process.env.AI_CHAT_LIMIT_PER_HOUR ?? '50', 10),
};
const WINDOW_MS = 60 * 60 * 1000;

function store(action: AiAction): SharedRateLimitStore {
  const s = new SharedRateLimitStore(`ai_rate:${action}:`);
  s.init({ windowMs: WINDOW_MS } as Options);
  return s;
}
const stores = { generate: store('generate'), chat: store('chat') };

/** Counts one request. `retryAfter` is in seconds. */
export async function takeAiHour(userId: string, action: AiAction): Promise<{ ok: boolean; limit: number; retryAfter: number }> {
  const { totalHits, resetTime } = await stores[action].increment(userId);
  const resetAt = resetTime?.getTime() ?? Date.now() + WINDOW_MS;
  return { ok: totalHits <= LIMITS[action], limit: LIMITS[action], retryAfter: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)) };
}
