/**
 * Studio opened on a site moderation took down (DECISIONS 2026-12-18): it cannot
 * be edited, so Studio goes to the site's page, which says why and how to appeal.
 */
import { it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';

const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
  useSearchParams: () => new URLSearchParams('edit=s1'),
  usePathname: () => '/showroom/create',
  useParams: () => ({}),
}));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', is_demo: false } }) }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Business: { filter: vi.fn().mockResolvedValue([{ id: 'b1', business_name: 'Selam' }]), update: vi.fn(), create: vi.fn() },
    Showroom: { create: vi.fn(), update: vi.fn() },
    UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() },
  },
}));
const apiFetch = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ apiFetch, default: { get: vi.fn().mockResolvedValue({ data: [] }) } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/showroom/BuilderForm', () => ({
  default: () => null,
}));
vi.mock('@/components/showroom/BuilderPreview', () => ({ default: () => <div data-testid="preview" /> }));

import ShowroomCreate from '@/views/ShowroomCreate';

it('goes to the page that explains the takedown', async () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) });
  apiFetch.mockResolvedValue({ ok: false, status: 410, json: async () => ({ error: 'site_unavailable', is_owner: true }) });
  render(<ShowroomCreate />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(replace).toHaveBeenCalledWith('/showrooms/s1');
});
