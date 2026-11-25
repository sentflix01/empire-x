'use client';
import { useEffect, useState } from 'react';
import client from '@/lib/api/client';

/**
 * Whether a feature flag is on, from its public check route
 * (backend/routes/flags.ts, e.g. "stories" → GET /api/flags/stories).
 *
 * Shows `fallback` until the server answers, so the screen does not jump
 * while the check loads, and keeps it if the check fails: the server enforces
 * any flag that guards data, so the fallback is only about what is shown.
 */
export function useFeatureFlag(route: string, fallback = true): boolean {
  const [enabled, setEnabled] = useState(fallback);
  useEffect(() => {
    let live = true;
    client.get(`/api/flags/${route}`)
      .then(({ data }) => { if (live && typeof data?.enabled_for_user === 'boolean') setEnabled(data.enabled_for_user); })
      .catch(() => { /* keep the fallback */ });
    return () => { live = false; };
  }, [route]);
  return enabled;
}
