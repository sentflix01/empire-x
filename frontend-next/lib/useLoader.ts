'use client';
/**
 * useLoader — load data once for a page and say whether it loaded, is still
 * loading or failed, with a retry (audit NB-324: failed requests used to be
 * shown as "nothing here", so a network error looked like an empty list).
 *
 *   const { data, status, retry, setData } = useLoader(() => api.list(), []);
 *   status === 'loading' → skeleton; 'error' → <ErrorState onRetry={retry} />.
 *
 * `deps` restart the load like an effect's dependencies. A load that finishes
 * after the page moved on (unmount or newer load) is ignored. Pages that move
 * to React Query (NB-090) can drop this hook.
 */
import { useCallback, useEffect, useState, type DependencyList, type Dispatch, type SetStateAction } from 'react';

export type LoadStatus = 'loading' | 'ready' | 'error';

export function useLoader<T>(load: () => Promise<T>, deps: DependencyList): {
  data: T | undefined;
  status: LoadStatus;
  retry: () => void;
  setData: Dispatch<SetStateAction<T | undefined>>;
} {
  const [data, setData] = useState<T | undefined>(undefined);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setStatus('loading');
    load().then(
      (value) => { if (live) { setData(value); setStatus('ready'); } },
      () => { if (live) setStatus('error'); },
    );
    return () => { live = false; };
    // The caller's deps decide when to load again, as with useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, status, retry, setData };
}
