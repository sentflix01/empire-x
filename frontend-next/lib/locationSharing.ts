/**
 * lib/locationSharing.ts: the browser side of sharing your own location with friends
 * (backend/lib/locationSharing.ts; DECISIONS 2026-12-31 "Personal location").
 *
 * The device where the person turned sharing on, or pressed "Update now", keeps their place current while the app is
 * open. Other devices never send one, so an old tablet at home cannot answer for the phone.
 */
import client from '@/lib/api/client';

export type LocationAudience = 'private' | 'friends' | 'selected';
export interface SharingFriend { user_id: string; display_name: string | null; avatar_url: string | null; selected: boolean }
export interface LocationSharing { audience: LocationAudience; located_at: string | null; friends: SharingFriend[] }
export interface FriendPlace { user_id: string; display_name: string | null; avatar_url: string | null; latitude: number; longitude: number; located_at: string }
export interface Place { lat: number; lon: number }

const URL = '/api/location-sharing';
export const UPDATE_EVERY_MS = 10 * 60 * 1000;
const key = (userId: string) => `nodbusiness_share_location_${userId}`;

export const getSharing = async (): Promise<LocationSharing> => (await client.get(URL)).data;
export const saveSharing = async (audience: LocationAudience, friendIds?: string[]): Promise<LocationSharing> =>
  (await client.put(URL, { audience, ...(friendIds ? { friend_ids: friendIds } : {}) })).data;
/** Friends whose place I may see now. Their position is rounded to about 1 km. */
export const friendPlaces = async (): Promise<FriendPlace[]> => (await client.get(`${URL}/friends`)).data;

/** The browser's position. Rejects when location is blocked, unsupported or slow: there is no default place here. */
export function devicePosition(maximumAge = 60_000): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { reject(new Error('no geolocation')); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }), reject, { timeout: 10_000, maximumAge });
  });
}

/** Sends this device's place and makes it the device that keeps it current. */
export async function sendPlace(userId: string, place: Place): Promise<void> {
  await client.put(`${URL}/position`, place);
  try { localStorage.setItem(key(userId), String(Date.now())); } catch { /* storage off: no updates while open, the place still goes after 24 hours */ }
}

export function stopUpdating(userId: string): void {
  try { localStorage.removeItem(key(userId)); } catch { /* nothing stored */ }
}

/** True when this device keeps the person's place current and the last update is old enough. */
export function updateDue(userId: string, now = Date.now()): boolean {
  try {
    const last = localStorage.getItem(key(userId));
    return last !== null && now - Number(last) >= UPDATE_EVERY_MS;
  } catch { return false; }
}

/** True when the browser would ask the person first: a background update must never open that question. */
export async function wouldAsk(): Promise<boolean> {
  try { return (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted'; } catch { return true; }
}
