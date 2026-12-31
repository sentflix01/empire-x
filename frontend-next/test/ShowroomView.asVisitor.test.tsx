/**
 * "View site" in the quick actions menu (DECISIONS 2026-12-31): the owner sees the
 * website as visitors do, without the owner's tools, and can bring them back.
 */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({ query: '', user: { id: 'owner-1' } as { id: string } | null }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'cafe' }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/showroom/cafe',
  useSearchParams: () => new URLSearchParams(state.query),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: any) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: null }), post: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Showroom: { get: vi.fn().mockResolvedValue(null) },
    Product: { filterPage: vi.fn().mockResolvedValue({ items: [], nextCursor: null }) },
    UserProfile: { filter: vi.fn().mockResolvedValue([]) },
  },
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/components/business/BusinessReviews', () => ({ default: () => null }));
vi.mock('@/components/showroom/OwnerSiteActions', () => ({ default: () => <p>owner tools</p> }));
vi.mock('@/components/showroom/WaitingListSection', () => ({ WaitingListPanel: () => null, default: () => null }));

import ShowroomViewPage from '@/views/ShowroomView';

const site = {
  id: 's1', slug: 'cafe', owner_id: 'owner-1', status: 'published', title: 'Cafe',
  sections: JSON.stringify([{ type: 'hero', title: 'Cafe' }, { type: 'about', title: 'About', content: 'Hi', page: 'about' }]),
};
const NOTE = 'site.view.asVisitor';
const show = (query: string, user: { id: string } | null) => { Object.assign(state, { query, user }); render(<ShowroomViewPage initialShowroom={site} />); };
afterEach(cleanup);

describe('the website as visitors see it', () => {
  it('hides the owner tools from the owner, and offers them back', () => {
    show('view=visitor', { id: 'owner-1' });
    expect(screen.queryByText('owner tools')).toBeNull();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'site.view.ownerTools' })).toHaveAttribute('href', '/showroom/cafe');
  });

  it('keeps the owner tools on the plain address', () => {
    show('', { id: 'owner-1' });
    expect(screen.getByText('owner tools')).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('says nothing to a real visitor', () => {
    show('view=visitor', { id: 'someone' });
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
