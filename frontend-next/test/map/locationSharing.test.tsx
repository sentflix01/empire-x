/** My location: private first, the place before the setting, and updates only from the device that shares. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/lib/i18n';
import LocationSharingSettings from '@/components/settings/LocationSharingSettings';
import SharedPlaceUpdater from '@/components/map/SharedPlaceUpdater';

const h = vi.hoisted(() => ({
  user: { id: 'me' }, server: { audience: 'private', located_at: null as string | null, picked: [] as string[] },
  put: vi.fn(), error: vi.fn(),
}));
const people = [['f1', 'Hana'], ['f2', 'Dawit']];
const answer = () => ({ data: { audience: h.server.audience, located_at: h.server.located_at, friends: people.map(([user_id, display_name]) => ({ user_id, display_name, avatar_url: null, selected: h.server.picked.includes(user_id) })) } });
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: async () => answer(), put: h.put } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: h.error } }));

const KEY = 'nodbusiness_share_location_me';
let allowed = true;
let permission = 'granted';
const locate = vi.fn((ok: (p: unknown) => void, no: (e: unknown) => void) => (allowed ? ok({ coords: { latitude: 9.0154, longitude: 38.7586 } }) : no(new Error('denied'))));

beforeEach(() => {
  allowed = true; permission = 'granted';
  h.server = { audience: 'private', located_at: null, picked: [] };
  h.error.mockReset(); locate.mockClear(); localStorage.clear();
  h.put.mockReset().mockImplementation(async (url: string, body: { audience?: string; friend_ids?: string[] }) => {
    if (url.endsWith('/position')) { h.server.located_at = new Date().toISOString(); return { data: null }; }
    h.server.audience = body.audience!;
    if (body.friend_ids) h.server.picked = body.friend_ids;
    if (body.audience === 'private') h.server.located_at = null;
    return answer();
  });
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition: locate }, permissions: { query: async () => ({ state: permission }) } }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const radio = (name: RegExp) => screen.getByRole('radio', { name }) as HTMLInputElement;
const status = () => screen.getByRole('status').textContent;

it('starts private and asks the browser for nothing', async () => {
  render(<LocationSharingSettings />);
  await screen.findByRole('status');
  expect(radio(/^Private/).checked).toBe(true);
  expect(status()).toContain('Nobody can see your location.');
  expect(locate).not.toHaveBeenCalled();
});

it('changes nothing when the browser refuses the place', async () => {
  allowed = false;
  render(<LocationSharingSettings />);
  await screen.findByRole('status');
  fireEvent.click(radio(/^Friends only/));
  await waitFor(() => expect(h.error).toHaveBeenCalled());
  expect(h.put).not.toHaveBeenCalled();
  expect(radio(/^Private/).checked).toBe(true);
});

it('shares with picked friends only after they are picked and saved, then private stops this device', async () => {
  render(<LocationSharingSettings />);
  await screen.findByRole('status');
  fireEvent.click(radio(/^Selected friends only/));
  expect(h.put).not.toHaveBeenCalled(); // choosing the option alone shares nothing
  expect(status()).toContain('Nobody');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Hana' }));
  fireEvent.click(screen.getByRole('button', { name: 'Share with 1 friend' }));
  await waitFor(() => expect(status()).toContain('Hana'));
  expect(status()).not.toContain('Dawit');
  expect(h.put.mock.calls[0]).toEqual(['/api/location-sharing', { audience: 'selected', friend_ids: ['f1'] }]);
  expect(localStorage.getItem(KEY)).not.toBeNull();
  await waitFor(() => expect(radio(/^Private/).closest('fieldset')!.disabled).toBe(false));
  fireEvent.click(radio(/^Private/));
  await waitFor(() => expect(status()).toContain('Nobody can see your location.'));
  expect(localStorage.getItem(KEY)).toBeNull();
});

const updates = async (last: number | null) => {
  if (last !== null) localStorage.setItem(KEY, String(last));
  render(<SharedPlaceUpdater userId="me" />);
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  return h.put.mock.calls.filter(([url]) => String(url).endsWith('/position')).length;
};
it('never sends a place from a device that does not share', async () => { expect(await updates(null)).toBe(0); expect(locate).not.toHaveBeenCalled(); });
it('sends one when the last is over 10 minutes old', async () => { expect(await updates(Date.now() - 11 * 60_000)).toBe(1); });
it('waits when the last is newer', async () => { expect(await updates(Date.now() - 60_000)).toBe(0); });
it('never opens the browser question by itself', async () => { permission = 'prompt'; expect(await updates(0)).toBe(0); expect(locate).not.toHaveBeenCalled(); });
it('sends nothing while the app is in the background', async () => {
  const spy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  expect(await updates(0)).toBe(0);
  spy.mockRestore();
});
it('stops when sharing was turned off elsewhere', async () => {
  h.put.mockRejectedValue({ response: { status: 409 } });
  await updates(0);
  expect(localStorage.getItem(KEY)).toBeNull();
});
