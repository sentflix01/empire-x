/**
 * While the API's edge is challenging requests, every failed call used to be
 * reported to /api/devops/errors/report: one more refused request each time,
 * logged as "[object Object]". Reports now pause during the busy period, the
 * busy error itself is never reported, and API errors are reported by message.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { post } }));

import GlobalErrorReporter from '@/components/GlobalErrorReporter';

function reject(reason: unknown) {
  const event = new Event('unhandledrejection', { cancelable: true }) as Event & { reason: unknown };
  Object.defineProperty(event, 'reason', { value: reason });
  window.dispatchEvent(event);
  return event;
}

describe('GlobalErrorReporter and a busy API', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({});
    render(<GlobalErrorReporter />);
  });

  it('reports an API error by its message and status', () => {
    reject({ error: 'Could not load posts', status: 500 });
    expect(post).toHaveBeenCalledWith('/api/devops/errors/report', expect.objectContaining({ message: 'Could not load posts (HTTP 500)' }));
  });

  it('never reports the busy error, and hides it from the console', () => {
    const event = reject({ error: 'The service is busy right now.', code: 'SERVICE_BUSY', status: 429 });
    expect(post).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('pauses every report until the busy period ends', () => {
    vi.useFakeTimers();
    try {
      window.dispatchEvent(new CustomEvent('nb:service-busy', { detail: { until: Date.now() + 30_000 } }));
      reject(new Error('Feed failed while busy'));
      expect(post).not.toHaveBeenCalled();
      vi.advanceTimersByTime(30_001);
      reject(new Error('A later, real problem'));
      expect(post).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
