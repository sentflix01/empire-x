'use client';
/**
 * RealModeContext — global toggle between "All users" and "Real users only" mode.
 *
 * When realMode = true:
 *   - All API requests send the header X-Real-Only: 1
 *   - The backend filters out all seed/demo users (is_seed = TRUE) from every response
 *   - Feed, profiles, messages, suggestions, search — everything shows real users only
 *
 * When realMode = false (default):
 *   - Normal mode — seed users and real users are mixed together
 */
import React, { createContext, useContext, useState, useLayoutEffect, useRef, ReactNode } from 'react';
import client from '@/lib/api/client';
import { invalidateLookups } from '@/lib/api/batchedLookups';

const STORAGE_KEY = 'nodbusiness_real_mode';

interface RealModeContextValue {
  realMode: boolean;
  toggleRealMode: () => void;
  setRealMode: (v: boolean) => void;
}

const RealModeContext = createContext<RealModeContextValue>({
  realMode: false,
  toggleRealMode: () => {},
  setRealMode: () => {},
});

function readSavedMode(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === 'true'; } catch { return false; /* storage may be disabled */ }
}

export function RealModeProvider({ children }: { children: ReactNode }) {
  // The server and the first client render both start in "all users" mode, so
  // pages render on the server (their HTML has the real content) and hydrate
  // without a mismatch. A saved "real users only" choice is restored right after.
  const [realMode, setRealModeState] = useState(false);
  // Changes only on an explicit toggle, which remounts the page so it refetches.
  const [generation, setGeneration] = useState(0);
  const interceptorId = useRef<number | null>(null);

  const syncInterceptor = (enabled: boolean) => {
    if (interceptorId.current !== null) {
      client.interceptors.request.eject(interceptorId.current);
      interceptorId.current = null;
    }
    if (enabled) {
      interceptorId.current = client.interceptors.request.use(config => {
        config.headers['X-Real-Only'] = '1';
        return config;
      });
    }
  };

  // Install the request policy before any page can fetch data. React runs all
  // layout effects before any passive effect (where pages and React Query
  // start their requests), so the first request already carries the header.
  useLayoutEffect(() => {
    const saved = readSavedMode();
    syncInterceptor(saved);
    if (saved) setRealModeState(true);
    return () => {
      if (interceptorId.current !== null) client.interceptors.request.eject(interceptorId.current);
      interceptorId.current = null;
    };
  }, []);

  const setRealMode = (enabled: boolean) => {
    // Update Axios synchronously so a query started by the same interaction
    // cannot escape before a passive effect installs the filter header.
    syncInterceptor(enabled);
    window.dispatchEvent(new Event('nb:real-mode-changed')); // empties the query cache (lib/query-client.ts)
    invalidateLookups(); // cached people and businesses were fetched in the other mode
    try { localStorage.setItem(STORAGE_KEY, String(enabled)); } catch { /* state still works for this page */ }
    setRealModeState(enabled);
    setGeneration((g) => g + 1);
  };
  const toggleRealMode = () => setRealMode(!realMode);

  return (
    <RealModeContext.Provider value={{ realMode, toggleRealMode, setRealMode }}>
      <React.Fragment key={generation}>{children}</React.Fragment>
    </RealModeContext.Provider>
  );
}

export const useRealMode = () => useContext(RealModeContext);
