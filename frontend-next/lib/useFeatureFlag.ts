'use client';
import { useEffect, useState } from 'react';
import client from '@/lib/api/client';

/**
 * Feature flag checks, from each flag's public route
 * (backend/routes/flags.ts, e.g. "stories" → GET /api/flags/stories).
 *
 * One answer per flag is shared by every component and kept for five minutes,
 * and a check already on its way is reused. A guest feed asked for
 * navigation-v2 twice on every load, and every page asked again on each
 * navigation, which added load while the API was being rate limited
 * (18 Dec 2026). A failed check is not kept, so the next caller asks again.
 * Flags only decide what is shown: the server enforces any flag that guards
 * data, so a five-minute-old answer is safe.
 */
const FLAG_TTL_MS = 5 * 60 * 1000;
const answers = new Map<string, { value: boolean; at: number }>();
const pending = new Map<string, Promise<boolean | null>>();
let generation = 0; // bumped on every clear, so an older check cannot store its answer

// Answers are per person: lib/api/client.ts announces a change of signed-in
// person (sign-in, sign-out, account switch) and every kept answer is dropped.
// The event name is repeated here so this file needs only the client's default export.
const VIEWER_CHANGED_EVENT = 'nb:viewer-changed';
if (typeof window !== 'undefined') {
  window.addEventListener(VIEWER_CHANGED_EVENT, () => clearFeatureFlagCache());
}

/** The flag's value for this user, or null when the check failed. */
export function fetchFeatureFlag(route: string, now = Date.now()): Promise<boolean | null> {
  const key = route;
  const known = answers.get(key);
  if (known && now - known.at < FLAG_TTL_MS) return Promise.resolve(known.value);
  const inFlight = pending.get(key);
  if (inFlight) return inFlight;
  const startedIn = generation;
  const request = client.get(`/api/flags/${route}`)
    .then(({ data }) => {
      if (typeof data?.enabled_for_user !== 'boolean') return null;
      if (startedIn === generation) answers.set(key, { value: data.enabled_for_user, at: Date.now() });
      return data.enabled_for_user as boolean;
    })
    .catch(() => null)
    .finally(() => { if (pending.get(key) === request) pending.delete(key); });
  pending.set(key, request);
  return request;
}

/** Forget every kept answer (a change of signed-in person, tests). */
export function clearFeatureFlagCache(): void {
  generation += 1;
  answers.clear();
  pending.clear();
}

/**
 * Whether a feature flag is on. Shows `fallback` until the server answers, so
 * the screen does not jump while the check loads, and keeps it if the check
 * fails.
 */
export function useFeatureFlag(route: string, fallback = true): boolean {
  const [enabled, setEnabled] = useState(() => answers.get(route)?.value ?? fallback);
  useEffect(() => {
    let live = true;
    void fetchFeatureFlag(route).then(value => { if (live && value !== null) setEnabled(value); });
    return () => { live = false; };
  }, [route]);
  return enabled;
}
