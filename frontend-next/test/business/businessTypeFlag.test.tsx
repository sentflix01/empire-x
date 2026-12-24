/**
 * The `business_type_picker` flag (DECISIONS 2026-11-25): on (the default)
 * shows the Category › Subcategory › Type picker and Studio's groups; off
 * brings back the older category grid without a deploy.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: api }));
const biz = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({
  entities: { Business: biz, UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() } },
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ refreshHasBusiness: vi.fn(), user: { id: 'u1' } }) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/map/DynamicMap', () => ({ withNoSSR: () => () => null }));
vi.mock('@/components/ui/ImageUpload', () => ({ default: () => null }));
vi.mock('@/components/business/PaymentAccountsManager', () => ({ default: () => null }));

import BusinessCreatePage from '@/views/BusinessCreate';
import { useFeatureFlag } from '@/lib/useFeatureFlag';

const flag = (enabled: boolean) => api.get.mockImplementation(async (url: string) =>
  url === '/api/flags/business-type-picker' ? { data: { name: 'business_type_picker', enabled_for_user: enabled } } : { data: [] });

beforeEach(() => { api.get.mockReset(); biz.create.mockReset().mockResolvedValue({ id: 'b1' }); });

describe('Create Business with the flag', () => {
  it('shows the type picker when the flag is on', async () => {
    flag(true);
    render(<BusinessCreatePage />);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/api/flags/business-type-picker'));
    expect(screen.getByTestId('business-type-field')).toBeInTheDocument();
    expect(screen.queryByTestId('legacy-category-field')).toBeNull();
  });

  it('brings back the older grid when the flag is off, and saves its category', async () => {
    flag(false);
    render(<BusinessCreatePage />);
    await screen.findByTestId('legacy-category-field');
    expect(screen.queryByTestId('business-type-field')).toBeNull();
    fireEvent.change(screen.getByLabelText('Business Name'), { target: { value: 'Selam Academy' } });
    fireEvent.click(screen.getByRole('button', { name: 'Course / Education' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create Business' })); });
    expect(biz.create).toHaveBeenCalledWith(expect.objectContaining({
      business_category: 'course', business_template: 'course_academy', business_main_category: 'Education', business_type: null,
    }));
  });
});

describe('useFeatureFlag', () => {
  function Probe({ route, fallback }: { route: string; fallback: boolean }) {
    return <span>{useFeatureFlag(route, fallback) ? 'on' : 'off'}</span>;
  }

  it('shows the fallback until the server answers, then the answer', async () => {
    let answer: (v: unknown) => void = () => {};
    api.get.mockReturnValue(new Promise((r) => { answer = r; }));
    render(<Probe route="stories" fallback />);
    expect(screen.getByText('on')).toBeInTheDocument();
    await act(async () => { answer({ data: { enabled_for_user: false } }); });
    expect(screen.getByText('off')).toBeInTheDocument();
  });

  it('keeps the fallback when the check fails', async () => {
    api.get.mockRejectedValue(new Error('offline'));
    render(<Probe route="stories" fallback={false} />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.getByText('off')).toBeInTheDocument();
  });
});
