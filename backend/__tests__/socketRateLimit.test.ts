/**
 * NB-303: each Socket.IO connection gets a token-bucket budget of events.
 */
import { createSocketBudget, SOCKET_EVENT_BURST, SOCKET_EVENTS_PER_SECOND, SOCKET_DROPS_BEFORE_DISCONNECT } from '../lib/socketRateLimit';

describe('createSocketBudget', () => {
  it('allows a burst, then drops and counts what is over it', () => {
    const b = createSocketBudget(5, 1, 0);
    const allowed = Array.from({ length: 8 }, () => b.take(0)).filter(Boolean).length;
    expect(allowed).toBe(5);
    expect(b.dropped).toBe(3);
  });

  it('refills at the sustained rate and never above the burst', () => {
    const b = createSocketBudget(5, 2, 0);
    for (let i = 0; i < 5; i++) b.take(0);
    expect(b.take(0)).toBe(false);
    expect(b.take(500)).toBe(true); // 0.5 s at 2/s = 1 token
    expect(b.take(500)).toBe(false);
    const later = 60_000;
    const allowed = Array.from({ length: 10 }, () => b.take(later)).filter(Boolean).length;
    expect(allowed).toBe(5);
  });

  it('has defaults that allow normal use and stop a flood', () => {
    expect(SOCKET_EVENT_BURST).toBeGreaterThanOrEqual(10);
    expect(SOCKET_EVENTS_PER_SECOND).toBeGreaterThanOrEqual(1);
    expect(SOCKET_DROPS_BEFORE_DISCONNECT).toBeGreaterThan(SOCKET_EVENT_BURST);
  });
});
