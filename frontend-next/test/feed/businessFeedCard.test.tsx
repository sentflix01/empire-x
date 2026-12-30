/**
 * The business card in the feed: who sees Message and where it leads, a
 * readable category on the cover, and texts that follow the chosen language.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn() }));
const auth = vi.hoisted(() => ({ user: null as { id: string } | null, isLoadingAuth: false }));
vi.mock('@/lib/api/client', () => ({ default: http, apiFetch: vi.fn() }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/feed', useSearchParams: () => new URLSearchParams() }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { BusinessFeedCard } from '@/components/feed/BusinessShowroomFeed';

const biz = { id: 'b1', owner_id: 'o1', business_name: 'Selam Toys', business_category: 'shop' };
const message = () => screen.queryByRole('button', { name: 'Message Selam Toys' });

beforeEach(() => {
  http.get.mockReset().mockResolvedValue({ data: [] });
  http.post.mockReset().mockResolvedValue({ data: { id: 'c1' } });
  router.push.mockReset();
  auth.user = null;
  window.history.replaceState(null, '', '/feed');
});
afterEach(async () => { await act(async () => { await i18n.changeLanguage('en'); }); });

describe('Business feed card', () => {
  it('shows Message to a guest and sends them to sign in and back', async () => {
    render(<BusinessFeedCard biz={biz} viewer={null} />);
    fireEvent.click(message()!);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/login?return=%2Ffeed'));
    expect(http.post).not.toHaveBeenCalled();
  });

  it('opens the business chat for a signed-in person', async () => {
    auth.user = { id: 'v1' };
    render(<BusinessFeedCard biz={biz} viewer={{ id: 'v1' }} />);
    fireEvent.click(message()!);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/messages/c1'));
    expect(http.post.mock.calls[0][1]).toMatchObject({ business_id: 'b1' });
  });

  it('shows no Message to the owner or on a Studio sample', () => {
    const { rerender } = render(<BusinessFeedCard biz={biz} viewer={{ id: 'o1' }} />);
    expect(message()).toBeNull();
    rerender(<BusinessFeedCard biz={biz} preview />);
    expect(message()).toBeNull();
  });

  it.each([
    [{ business_category: 'business' }, 'Business'],
    [{ business_category: 'real_estate' }, 'Real Estate'],
    [{ business_category: 'shop', business_type: 'Toy Store' }, 'Toy Store'],
    [{ business_category: '' }, 'Business'],
  ])('names the category readably: %o', (fields, label) => {
    render(<BusinessFeedCard biz={{ ...biz, ...fields }} viewer={null} />);
    expect(screen.getByTestId('biz-category').textContent).toBe(label);
  });

  it('takes Visit and See all from the chosen language', async () => {
    i18n.addResourceBundle('xx', 'translation', { businessFeed: { visit: 'VISIT-XX' }, spotlight: { visitBusiness: 'BUSINESS-XX', seeAll: 'ALL-XX' } });
    await act(async () => { await i18n.changeLanguage('xx'); });
    const { unmount } = render(<BusinessFeedCard biz={biz} viewer={null} />);
    expect(screen.getByRole('link', { name: 'VISIT-XX' })).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'BUSINESS-XX' })).toBeTruthy();
    unmount();
    render(<BusinessFeedCard viewer={null} biz={{ ...biz, showroom_id: 's1', business_sections: JSON.stringify([{ type: 'services', services: [{ name: 'Haircut', price: '300' }] }]) }} />);
    expect(await screen.findByRole('link', { name: 'ALL-XX' })).toBeTruthy();
  });
});
