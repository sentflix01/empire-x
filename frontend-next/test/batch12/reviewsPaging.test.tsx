/**
 * NB-478: the product page loads reviews a page at a time and fetches the
 * person's own review separately, so it is found even past the first page.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), delete: vi.fn() } }));
vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ReviewsSection from '@/components/product/ReviewsSection';

const review = (id: number, comment: string, reviewer = `u${id}`) => ({
  id, product_id: 'p1', reviewer_id: reviewer, rating: 4, comment, created_at: '2026-12-01T00:00:00Z', display_name: `Person ${id}`, avatar_url: null,
});

beforeEach(() => { get.mockReset(); });

describe('ReviewsSection paging (NB-478)', () => {
  it('shows the first page, then the next page on "Show more reviews"', async () => {
    get.mockImplementation((url: string, opts?: { params?: { cursor?: string } }) => {
      if (url.endsWith('/mine')) return Promise.resolve({ data: null });
      if (opts?.params?.cursor === 'c1') return Promise.resolve({ data: { reviews: [review(3, 'third')], next_cursor: null } });
      return Promise.resolve({ data: { reviews: [review(1, 'first'), review(2, 'second')], next_cursor: 'c1' } });
    });
    render(<ReviewsSection productId="p1" currentUser={{ id: 'me' }} />);
    expect(await screen.findByText('first')).toBeInTheDocument();
    expect(screen.queryByText('third')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more reviews' }));
    expect(await screen.findByText('third')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more reviews' })).not.toBeInTheDocument());
    expect(get).toHaveBeenCalledWith('/api/reviews/product/p1/mine');
  });

  it('still reads the older plain-array answer', async () => {
    get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('/mine') ? null : [review(1, 'only')] }));
    render(<ReviewsSection productId="p1" currentUser={null} />);
    expect(await screen.findByText('only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more reviews' })).not.toBeInTheDocument();
  });
});
