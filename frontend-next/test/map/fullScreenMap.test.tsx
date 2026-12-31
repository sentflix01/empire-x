/** The full-screen map: what each button shows, who is told, and how it closes. */
import { beforeEach, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, TileLayer } from 'react-leaflet';
import '@/lib/i18n';
import FullScreenMap from '@/components/map/FullScreenMap';

const h = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null, get: vi.fn(), audience: 'private', friends: [] as unknown[] }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: h.get } }));
vi.mock('react-leaflet-cluster', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/profile/ProfilePeek', () => ({
  default: ({ authorId, initialView, onClose }: { authorId: string; initialView: string; onClose: () => void }) => {
    React.useEffect(() => {
      const close = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
      document.addEventListener('keydown', close);
      return () => document.removeEventListener('keydown', close);
    }, [onClose]);
    return <p>{`profile ${authorId} ${initialView}`}</p>;
  },
}));

const makeIcon = (label: string) => L.divIcon({ html: label });
const onClose = vi.fn();
const open = () => render(<FullScreenMap parts={{ MapContainer, TileLayer, Marker, Circle }} makeIcon={makeIcon} center={[9, 38.75]} me={{ lat: 9, lon: 38.75 }} radiusKm={10} onClose={onClose} />);
const pins = () => [...document.querySelectorAll('.leaflet-marker-icon')].map((pin) => pin.textContent).sort();
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  h.user = { id: 'me' };
  h.audience = 'private';
  h.friends = [{ user_id: 'f1', display_name: 'Hana', avatar_url: null, latitude: 9.02, longitude: 38.74, located_at: '2026-12-31T00:00:00Z' }];
  onClose.mockReset();
  h.get.mockReset().mockImplementation(async (url: string, options?: { params?: { type?: string } }) => {
    if (url === '/api/location-sharing/friends') return { data: h.friends };
    if (url === '/api/location-sharing') return { data: { audience: h.audience, located_at: null, friends: [{ user_id: 'f1', display_name: 'Hana', avatar_url: null, selected: false }] } };
    return { data: options?.params?.type === 'products'
      ? { products: [{ id: 'p1', seller_id: 's1', title: 'Coffee', latitude: '9.01', longitude: '38.75' }] }
      : { businesses: [{ id: 'b1', owner_id: 's1', business_name: 'Shop', latitude: '9.0', longitude: '38.76' }] } };
  });
});

it('shows businesses, products and friends, and each button shows its own', async () => {
  open();
  await waitFor(() => expect(pins()).toEqual(['Coffee', 'Hana', 'Shop', 'You']));
  fireEvent.click(button('Friends'));
  expect(pins()).toEqual(['Hana', 'You']);
  fireEvent.click(button('Businesses'));
  expect(pins()).toEqual(['Coffee', 'Shop', 'You']);
  expect(button('Businesses').getAttribute('aria-pressed')).toBe('true');
});

it('says who can see you, with the way to change it', async () => {
  open();
  const link = await screen.findByRole('link', { name: /Nobody can see your location/ });
  expect(link.getAttribute('href')).toBe('/privacy#location');
});

it('counts the friends who can see you', async () => {
  h.audience = 'friends';
  open();
  expect(await screen.findByText(/1 friend can see your area/)).toBeTruthy();
});

it('says so when no friend shares', async () => {
  h.friends = [];
  open();
  await waitFor(() => expect(pins()).toEqual(['Coffee', 'Shop', 'You']));
  fireEvent.click(button('Friends'));
  expect(screen.getByText('No friends share their location with you right now.')).toBeTruthy();
});

it('a guest sees businesses only and asks for nobody', async () => {
  h.user = null;
  open();
  await waitFor(() => expect(pins()).toEqual(['Coffee', 'Shop', 'You']));
  expect(screen.queryByRole('button', { name: 'Friends' })).toBeNull();
  expect(h.get.mock.calls.some(([url]) => String(url).includes('location-sharing'))).toBe(false);
});

it('a friend opens as a person; Esc closes the profile first, then the map', async () => {
  open();
  await waitFor(() => expect(pins()).toContain('Hana'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Hana'));
  expect(screen.getByText('profile f1 personal')).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.queryByText('profile f1 personal')).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('takes the keyboard and keeps it', () => {
  open();
  expect(document.activeElement).toBe(button('Close full-screen map'));
  const dialog = screen.getByRole('dialog');
  const items = [...dialog.querySelectorAll<HTMLElement>('a[href], button, [tabindex="0"]')];
  items[items.length - 1].focus();
  fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(items[items.length - 1]);
});
