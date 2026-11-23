import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

const { installRequestInterceptor, ejectRequestInterceptor, handlers } = vi.hoisted(() => {
  const handlers: Array<(config: { headers: Record<string, unknown> }) => unknown> = [];
  return {
    handlers,
    installRequestInterceptor: vi.fn((handler: (config: { headers: Record<string, unknown> }) => unknown) => {
      handlers.push(handler);
      return handlers.length;
    }),
    ejectRequestInterceptor: vi.fn(),
  };
});

vi.mock('@/lib/api/client', () => ({
  default: {
    interceptors: {
      request: {
        use: installRequestInterceptor,
        eject: ejectRequestInterceptor,
      },
    },
  },
}));

const invalidateLookups = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/batchedLookups', () => ({ invalidateLookups }));

import { RealModeProvider, useRealMode } from '@/lib/RealModeContext';

function Probe() {
  const { realMode, toggleRealMode } = useRealMode();
  return (
    <div>
      <output>{realMode ? 'real' : 'all'}</output>
      <button onClick={toggleRealMode}>Toggle mode</button>
    </div>
  );
}

describe('RealModeProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    handlers.length = 0;
    installRequestInterceptor.mockClear();
    ejectRequestInterceptor.mockClear();
    invalidateLookups.mockClear();
  });

  it('installs the real-only request header before mounting page content when enabled in storage', async () => {
    localStorage.setItem('nodbusiness_real_mode', 'true');
    render(<RealModeProvider><Probe /></RealModeProvider>);

    await waitFor(() => expect(screen.getByText('real')).toBeTruthy());
    expect(installRequestInterceptor).toHaveBeenCalledTimes(1);
    const config = { headers: {} as Record<string, unknown> };
    handlers[0](config);
    expect(config.headers['X-Real-Only']).toBe('1');
  });

  it('switches the request header synchronously with the mode toggle', async () => {
    render(<RealModeProvider><Probe /></RealModeProvider>);
    await waitFor(() => expect(screen.getByText('all')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Toggle mode' }));
    expect(invalidateLookups).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(screen.getByText('real')).toBeTruthy());
    expect(installRequestInterceptor).toHaveBeenCalledTimes(1);
    const config = { headers: {} as Record<string, unknown> };
    handlers.at(-1)?.(config);
    expect(config.headers['X-Real-Only']).toBe('1');
  });

  it('renders page content on the server instead of an empty placeholder', () => {
    const html = renderToString(<RealModeProvider><p>Fresh coffee beans</p></RealModeProvider>);
    expect(html).toContain('Fresh coffee beans');
    expect(html).not.toContain('aria-busy');
  });

  it('has the header in place before page effects fetch, without remounting the page', async () => {
    localStorage.setItem('nodbusiness_real_mode', 'true');
    const headerAtFetch: unknown[] = [];
    let mounts = 0;
    function Fetcher() {
      React.useEffect(() => {
        mounts += 1;
        const config = { headers: {} as Record<string, unknown> };
        handlers.forEach((h) => h(config));
        headerAtFetch.push(config.headers['X-Real-Only']);
      }, []);
      return <Probe />;
    }
    render(<RealModeProvider><Fetcher /></RealModeProvider>);
    await waitFor(() => expect(screen.getByText('real')).toBeTruthy());
    expect(headerAtFetch[0]).toBe('1');
    expect(mounts).toBe(1);
  });
});
