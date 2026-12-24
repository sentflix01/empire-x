/**
 * lib/socketRateLimit.ts — a budget of events per Socket.IO connection (audit NB-303).
 *
 * join_conversation, typing and join_business_tracking each run database
 * queries against a small pool (5 connections by default), and nothing limited
 * how often one connection could send them. Each connection now gets a token
 * bucket: SOCKET_EVENT_BURST events at once, refilled at SOCKET_EVENTS_PER_SECOND.
 * Events over the budget are dropped; a connection that keeps sending past it
 * (SOCKET_DROPS_BEFORE_DISCONNECT drops) is disconnected.
 *
 * In process memory on purpose: a connection lives on one instance, so the
 * budget does not need to be shared, and it costs no Redis commands.
 */

/** Events a connection may send at once (a page opening several chats). */
export const SOCKET_EVENT_BURST = 30;
/** Sustained events per second (typing sends at most one every 3 s per chat). */
export const SOCKET_EVENTS_PER_SECOND = 3;
/** Dropped events after which the connection is closed. */
export const SOCKET_DROPS_BEFORE_DISCONNECT = 100;

export interface SocketBudget {
  /** True when the event may run; false when it is over the budget. */
  take(now?: number): boolean;
  /** Events dropped so far. */
  readonly dropped: number;
}

export function createSocketBudget(
  burst = SOCKET_EVENT_BURST,
  perSecond = SOCKET_EVENTS_PER_SECOND,
  start = Date.now(),
): SocketBudget {
  let tokens = burst;
  let last = start;
  let dropped = 0;
  return {
    take(now = Date.now()) {
      tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
      last = now;
      if (tokens >= 1) { tokens -= 1; return true; }
      dropped += 1;
      return false;
    },
    get dropped() { return dropped; },
  };
}
