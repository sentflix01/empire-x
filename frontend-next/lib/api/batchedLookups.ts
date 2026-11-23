/**
 * Batched, cached lookups for data many cards need at once.
 *
 * The feed renders one PostCard per post and each card used to ask for its
 * author's profile and businesses separately: 15 posts from 4 authors meant
 * up to 30 requests, the same author fetched again for every post. These
 * loaders collect ids requested within a short window, fetch them in one
 * request (?user_ids= / ?owner_ids=, max 50 per request), share in-flight
 * requests, and keep results for a minute.
 *
 * What these return depends on who is asking (contact fields are redacted per
 * viewer; "real users only" hides seeded people), so the cache is dropped
 * after any profile or business write, after sign-in or sign-out, and when
 * the real-users switch changes (RealModeContext).
 */
import client from '@/lib/api/client';
import type { UserProfile, Business } from '@/lib/api/entities';

const WINDOW_MS = 15;
const MAX_IDS = 50;
const TTL_MS = 60_000;

interface Batcher<T> {
  /** All rows for one id (empty when none). Rejects if the request fails. */
  get(id: string): Promise<T[]>;
  /** Drop cached rows, e.g. after the user edits their own profile. */
  invalidate(id?: string): void;
}

export function createBatcher<T>(fetchMany: (ids: string[]) => Promise<T[]>, idOf: (row: T) => string | undefined): Batcher<T> {
  const cache = new Map<string, { at: number; promise: Promise<T[]> }>();
  let queue = new Map<string, { resolve: (rows: T[]) => void; reject: (err: unknown) => void }[]>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    timer = null;
    const batch = queue;
    queue = new Map();
    const ids = [...batch.keys()];
    for (let i = 0; i < ids.length; i += MAX_IDS) {
      const chunk = ids.slice(i, i + MAX_IDS);
      fetchMany(chunk).then((rows) => {
        const byId = new Map<string, T[]>();
        for (const row of Array.isArray(rows) ? rows : []) {
          const id = idOf(row);
          if (id) byId.set(id, [...(byId.get(id) ?? []), row]);
        }
        for (const id of chunk) batch.get(id)?.forEach((w) => w.resolve(byId.get(id) ?? []));
      }).catch((err) => {
        for (const id of chunk) {
          cache.delete(id); // let a later call retry
          batch.get(id)?.forEach((w) => w.reject(err));
        }
      });
    }
  };

  return {
    get(id: string) {
      const hit = cache.get(id);
      if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
      const promise = new Promise<T[]>((resolve, reject) => {
        queue.set(id, [...(queue.get(id) ?? []), { resolve, reject }]);
        if (!timer) timer = setTimeout(flush, WINDOW_MS);
      });
      cache.set(id, { at: Date.now(), promise });
      return promise;
    },
    invalidate(id?: string) {
      if (id) cache.delete(id); else cache.clear();
    },
  };
}

const profiles = createBatcher<UserProfile>(
  async (ids) => (await client.get('/api/profiles', { params: { user_ids: ids.join(',') } })).data,
  (row) => (row as { user_id?: string }).user_id,
);

const businesses = createBatcher<Business>(
  async (ids) => (await client.get('/api/businesses', { params: { owner_ids: ids.join(','), sort: '-created_at' } })).data,
  (row) => (row as { owner_id?: string }).owner_id,
);

/** The profile rows for a user (same shape as UserProfile.filter({ user_id })). */
export const loadUserProfiles = (userId: string) => profiles.get(userId);
/** The businesses a user owns (same shape as Business.filter({ owner_id })). */
export const loadOwnerBusinesses = (ownerId: string) => businesses.get(ownerId);
/** Drop cached rows: one user's, or all of them. */
export function invalidateLookups(userId?: string) {
  profiles.invalidate(userId);
  businesses.invalidate(userId);
}

/** True for a successful request after which cached lookups may be wrong. */
export function changesLookups(method: string | undefined, url: string | undefined): boolean {
  if (!method || method.toLowerCase() === 'get' || !url) return false;
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  if (/^\/api\/(?:profiles|businesses)(?:[/?]|$)/.test(path)) return true;
  return /^\/api\/auth\//.test(path) && !/^\/api\/auth\/refresh(?:[/?]|$)/.test(path);
}

// Writes go through many views (profile edit, onboarding, business and site
// builders, follows), so the cache is cleared here rather than at each call.
client.interceptors?.response?.use((res) => {
  if (changesLookups(res.config?.method, res.config?.url)) invalidateLookups();
  return res;
});
