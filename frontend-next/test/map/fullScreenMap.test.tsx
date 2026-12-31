/** The full-screen map: what each button shows, who is told, and how it closes. */
import { beforeEach, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, TileLayer } from 'react-leaflet';
import '@/lib/i18n';
import FullScreenMap from '@/components/map/FullScreenMap';
import { businessPicture, directionsHref, offerAction, widerRadius, type OfferBusiness } from '@/lib/nearbyOffers';

const h = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null, get: vi.fn(), audience: 'private', friends: [] as unknown[], fail: false }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: h.get } }));
vi.mock('react-leaflet-cluster', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/profile/ProfilePeek', () => ({
  default: function PeekStub({ authorId, initialView, onClose }: { authorId: string; initialView: string; onClose: () => void }) {
    React.useEffect(() => {
      const close = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
      document.addEventListener('keydown', close);
      return () => document.removeEventListener('keydown', close);
    }, [onClose]);
    return <p>{`profile ${authorId} ${initialView}`}</p>;
  },
}));

const SHOP: OfferBusiness = { id: 'b1', owner_id: 's1', business_name: 'Shop', business_type: 'Gift Shop', business_main_category: null, business_category: 'shop', logo_url: null, average_rating: null,
  review_count: 0, site_id: null, latitude: '9.0', longitude: '38.76', distance_km: 1, exact: false, offers: [], offer_count: 0, from_price: null, from_currency: null };
const CAFE: OfferBusiness = { ...SHOP, id: 'b2', owner_id: 's2', business_name: 'Cafe <b>', business_type: 'Coffee Shop', site_id: 'w2', exact: true };
const FOUND = { offers: [{ kind: 'product', id: 'p1', name: 'Iced coffee', price: '80', currency: 'ETB', image: null, free: false }], offer_count: 4, from_price: '80', from_currency: 'ETB' };
const makeIcon = (label: string) => L.divIcon({ html: label });
const onClose = vi.fn();
const open = (initialQuery?: string) => render(<FullScreenMap initialQuery={initialQuery} parts={{ MapContainer, TileLayer, Marker, Circle }} makeIcon={makeIcon} center={[9, 38.75]} me={{ lat: 9, lon: 38.75 }} radiusKm={10} onClose={onClose} />);
const pins = () => [...document.querySelectorAll('.leaflet-marker-icon')].map((pin) => pin.textContent).sort();
const search = (text: string) => {
  fireEvent.change(screen.getByLabelText('Search for a product or service near you'), { target: { value: text } });
  fireEvent.click(button('Search'));
};
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  h.user = { id: 'me' };
  h.audience = 'private';
  h.fail = false;
  h.friends = [{ user_id: 'f1', display_name: 'Hana', avatar_url: null, latitude: 9.02, longitude: 38.74, located_at: '2026-12-31T00:00:00Z' }];
  onClose.mockReset();
  h.get.mockReset().mockImplementation(async (url: string, options?: { params?: { q?: string; radius_km?: number } }) => {
    if (url === '/api/location-sharing/friends') return { data: h.friends };
    if (url === '/api/location-sharing') return { data: { audience: h.audience, located_at: null, friends: [{ user_id: 'f1', display_name: 'Hana', avatar_url: null, selected: false }] } };
    if (h.fail) throw new Error('down');
    const { q, radius_km: km } = options!.params!;
    if (!q) return { data: { radius_km: km, businesses: [SHOP, CAFE], unplaced: [] } };
    return { data: { radius_km: km, businesses: q === 'coffee' || Number(km) > 10 ? [{ ...CAFE, ...FOUND }] : [], unplaced: q === 'coffee' ? [{ ...SHOP, id: 'b3', business_name: 'Online Buna', latitude: null, longitude: null, distance_km: null, exact: false }] : [] } };
  });
});

it('shows businesses and friends, and each button shows its own', async () => {
  open();
  await waitFor(() => expect(pins()).toEqual(['Hana', 'You', '☕Cafe <b>', '🛍️Shop']));
  fireEvent.click(button('Friends'));
  expect(pins()).toEqual(['Hana', 'You']);
  fireEvent.click(button('Businesses'));
  expect(pins()).toEqual(['You', '☕Cafe <b>', '🛍️Shop']);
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
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>', '🛍️Shop']));
  fireEvent.click(button('Friends'));
  expect(screen.getByText('No friends share their location with you right now.')).toBeTruthy();
});

it('a guest sees businesses only and asks for nobody', async () => {
  h.user = null;
  open();
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>', '🛍️Shop']));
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
  const items = [...dialog.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex="0"]')];
  items[items.length - 1].focus();
  fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(items[items.length - 1]);
});

it('a search leaves only who offers it: one marker with the price, and the same list below', async () => {
  open();
  await waitFor(() => expect(pins()).toContain('Hana'));
  search(' coffee ');
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>from 80 ETB']));
  expect(h.get).toHaveBeenLastCalledWith('/api/maps/nearby/offers', { params: { q: 'coffee', lat: 9, lon: 38.75, radius_km: 10 } });
  expect(screen.queryByRole('button', { name: 'Friends' })).toBeNull();
  const list = within(screen.getByRole('region', { name: 'Businesses found' }));
  expect(list.getByText('1 business for “coffee” within 10 km')).toBeTruthy();
  expect(list.getByText('and 3 more')).toBeTruthy();
  expect(list.getByText('Also found, no map location')).toBeTruthy();
  expect(list.getByText('Online Buna')).toBeTruthy();
  fireEvent.click(button('Hide list'));
  expect(list.queryByText('Iced coffee')).toBeNull();
});

it('a marker opens its card, and the card says what to do next', async () => {
  open('coffee'); // what was already searched on the page
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>from 80 ETB']));
  fireEvent.click(document.querySelector('[role="dialog"] .leaflet-marker-icon [aria-hidden]')!);
  const card = await screen.findByRole('button', { name: /Cafe <b>.*Iced coffee/, expanded: true });
  expect(card).toBeTruthy();
  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
  expect(href('Order')).toBe('/products/p1');
  expect(href('Open business')).toBe('/showrooms/w2');
  expect(href('Directions')).toBe('https://www.google.com/maps/dir/?api=1&destination=9.0,38.76');
  fireEvent.click(card);
  expect(screen.queryByRole('link', { name: 'Order' })).toBeNull();
});

it('before a search a marker opens the same card; a private address gets no directions', async () => {
  open();
  await waitFor(() => expect(pins()).toContain('🛍️Shop'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Shop'));
  expect(screen.getByText(/keeps its street address private/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Directions' })).toBeNull();
  fireEvent.click(button('Open business'));
  expect(screen.getByText('profile s1 business')).toBeTruthy();
});

it('nothing nearby offers to look further away', async () => {
  open();
  search('pottery');
  fireEvent.click(await screen.findByRole('button', { name: 'Look within 25 km' }));
  expect(h.get.mock.calls.some(([, o]) => o?.params?.q === 'pottery' && o.params.radius_km === 10)).toBe(true);
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>from 80 ETB']));
  expect(h.get.mock.lastCall![1].params.radius_km).toBe(25);
});

it('Esc clears the search first, and everyone comes back', async () => {
  open('coffee');
  await waitFor(() => expect(pins()).toEqual(['You', '☕Cafe <b>from 80 ETB']));
  fireEvent.keyDown(document.body, { key: 'Escape' });
  await waitFor(() => expect(pins()).toEqual(['Hana', 'You', '☕Cafe <b>', '🛍️Shop']));
  expect(onClose).not.toHaveBeenCalled();
});

it('says when the search did not work; the same words can be searched again', async () => {
  h.fail = true;
  open('coffee');
  expect(await screen.findByText('The search did not work. Try again.')).toBeTruthy();
  h.fail = false;
  fireEvent.click(button('Search'));
  await waitFor(() => expect(pins()).toContain('☕Cafe <b>from 80 ETB'));
});

it('picks the picture, the next step and the next distance', () => {
  const offer = (kind: string) => ({ ...CAFE, offers: [{ ...FOUND.offers[0], kind }] }) as OfferBusiness;
  expect([offer('room'), offer('vehicle'), offer('tour'), offer('product'), { ...SHOP, business_type: 'Hair Salon' }, { ...SHOP, business_name: 'X', business_type: null, business_main_category: 'Beauty & Personal Care' }].map(businessPicture))
    .toEqual(['🛏️', '🚗', '🧭', '☕', '✂️', '💄']);
  expect(offerAction(offer('service'))).toEqual({ href: '/showrooms/w2', label: 'book' });
  expect(offerAction({ ...offer('service'), site_id: null })).toBeNull();
  expect(directionsHref(SHOP)).toBeNull();
  expect([5, 10, 20, 60, 100].map(widerRadius)).toEqual([10, 25, 50, 100, null]);
});
