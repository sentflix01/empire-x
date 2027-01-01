/** "List product" is for people who can sell: owners, and visitors who may start (owner, 1 Jan 2027). */
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const auth = vi.hoisted(() => ({ value: {} as object }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn() }), usePathname: () => '/marketplace' }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: { products: [], items: [] } }) } }));
import Marketplace from '@/views/Marketplace';

afterEach(cleanup);
it.each([
  ['an owner', { user: { has_business: true }, authChecked: true }, true],
  ['a visitor', { user: null, authChecked: true }, true],
  ['someone without a business', { user: { has_business: false }, authChecked: true }, false],
  ['nobody yet', { user: null, authChecked: false }, false],
])('is shown to %s: see the third value', (_who, value, shown) => {
  auth.value = value;
  render(<Marketplace />);
  expect(Array.from(document.querySelectorAll('a')).some((a) => a.getAttribute('href') === '/products/create')).toBe(shown);
});
