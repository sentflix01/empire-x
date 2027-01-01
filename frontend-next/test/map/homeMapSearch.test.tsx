/** The Home map's search: the same businesses, markers and cards as the full-screen map. */
import { beforeEach, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@/lib/i18n';
import HomeMapTab from '@/components/map/HomeMapTab';

const h = vi.hoisted(() => ({ get: vi.fn(), fail: false }));
vi.mock('@/lib/api/client', () => ({ default: { get: h.get } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-leaflet-cluster', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/profile/ProfilePeek', () => ({ default: ({ authorId, initialView }: { authorId: string; initialView: string }) => <p>{`profile ${authorId} ${initialView}`}</p> }));

const BARBER = { id: 'b1', owner_id: 's1', business_name: 'Dawit Barber', business_type: 'Hair Salon', business_main_category: null, business_category: 'shop', logo_url: null, average_rating: null, review_count: 0,
  site_id: null, latitude: 9.02, longitude: 38.754, distance_km: 1, exact: true, offers: [{ kind: 'service', id: 'v1', name: 'Haircut', price: '250', currency: 'ETB', image: null, free: false }],
  offer_count: 2, from_price: '250', from_currency: 'ETB' };
const ONLINE = { ...BARBER, id: 'b2', owner_id: 's2', business_name: 'Online Hair', latitude: null, longitude: null, distance_km: null, exact: false };

const pins = () => [...document.querySelectorAll('.leaflet-marker-icon')].map((pin) => pin.textContent);
const search = (text: string) => {
  fireEvent.change(screen.getByLabelText('Search for a product or service near you'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
};
const asked = () => h.get.mock.calls.filter(([url]) => url === '/api/maps/nearby/offers').map(([, o]) => o.params);

beforeEach(() => {
  h.fail = false;
  Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
  h.get.mockReset().mockImplementation(async (url: string, o: { params: { q: string; radius_km: number } }) => {
    if (h.fail) throw new Error('down');
    if (url === '/api/search') return { data: { users: [{ user_id: 'u1', display_name: 'Hana' }] } };
    if (o.params.q === 'haircut') return { data: { radius_km: 10, businesses: [BARBER], unplaced: [ONLINE] } };
    return { data: { radius_km: o.params.radius_km, businesses: o.params.radius_km > 10 ? [BARBER] : [], unplaced: [] } };
  });
});

it('finds a service, even without the browser location: one marker with its price, and the list', async () => {
  render(<HomeMapTab user={null} />);
  expect(screen.getByText('Find who has it near you')).toBeInTheDocument();
  await waitFor(() => expect(document.querySelector('.leaflet-container')).not.toBeNull());
  search('haircut');
  const list = await screen.findByRole('region', { name: 'Businesses found' });
  expect(screen.getByRole('status').textContent).toBe('1 business for “haircut” within 10 km');
  // Leaflet adds the pin just after the list is drawn, so wait for it.
  await waitFor(() => expect(pins()).toEqual(['✂️Dawit Barberfrom 250 ETB']));
  expect(within(list).getByText('Online Hair')).toBeInTheDocument();
  expect(h.get.mock.calls.some(([url]) => String(url).includes('product-search'))).toBe(false);

  fireEvent.click(within(list).getByRole('button', { name: /Dawit Barber/ }));
  expect(pins()).toHaveLength(1);
  fireEvent.click(within(list).getByRole('button', { name: 'Open business' }));
  expect(screen.getByText('profile s1 business')).toBeInTheDocument();
});

it('typing does not change the results until the next search, and clearing removes them', async () => {
  render(<HomeMapTab user={null} />);
  search('haircut');
  await screen.findByText('1 business for “haircut” within 10 km');
  fireEvent.change(screen.getByLabelText('Search for a product or service near you'), { target: { value: 'haircuts for' } });
  expect(screen.getByText('1 business for “haircut” within 10 km')).toBeInTheDocument();
  expect(asked()).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.queryByRole('region', { name: 'Businesses found' })).toBeNull();
  expect(screen.getByText('Find who has it near you')).toBeInTheDocument();
});

it('offers to look further when nobody nearby has it', async () => {
  render(<HomeMapTab user={null} />);
  search('clay pot');
  fireEvent.click(await screen.findByRole('button', { name: 'Look within 25 km' }));
  await screen.findByText('1 business for “clay pot” within 25 km');
});

it('a kind of business is a one-tap search', async () => {
  render(<HomeMapTab user={null} />);
  fireEvent.click(screen.getByRole('button', { name: 'Real Estate' }));
  await waitFor(() => expect(asked()[0]).toMatchObject({ q: 'real estate', radius_km: 10 }));
});

it('still finds people, without pins', async () => {
  render(<HomeMapTab user={null} />);
  search('@hana');
  expect(await screen.findByText('1 person found for “hana” within 10 km')).toBeInTheDocument();
  expect(pins()).toEqual([]);
});

it('says so when the search fails, and the same words can be tried again', async () => {
  h.fail = true;
  render(<HomeMapTab user={null} />);
  search('haircut');
  await screen.findByText('The search did not work. Try again.');
  h.fail = false;
  search('haircut');
  await screen.findByText('1 business for “haircut” within 10 km');
});
