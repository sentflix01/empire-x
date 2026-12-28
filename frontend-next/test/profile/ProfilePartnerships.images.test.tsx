/**
 * Partner storefronts on a profile: SafeImage fills its nearest positioned
 * parent, so the logo and each product photo need a box of their own.
 */
import React from 'react';
import '@/lib/i18n';
import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { forProfile } = vi.hoisted(() => ({ forProfile: vi.fn() }));
vi.mock('@/lib/api/profilePartnerships', () => ({ profilePartnershipsApi: { forProfile } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/usePlanFeatures', () => ({ usePlanFeatures: () => ({ locked: () => false }) }));
vi.mock('@/components/checkout/PurchaseModal', () => ({ default: () => null }));

import ProfilePartnerships from '@/components/profile/ProfilePartnerships';

it('keeps the business logo and product photos inside their own boxes', async () => {
  forProfile.mockResolvedValue([{
    id: 'deal-1', profile_owner_id: 'person-1', profile_owner_name: 'Sara', business_name: 'Abebe Electronics',
    business_logo_url: 'https://cdn.example.com/logo.png', commission_rate: 0.1, ends_at: '2999-01-01T00:00:00Z', share_code: 'abc',
    products: [{ id: 'p1', title: 'Phone', price: 500, currency: 'ETB', images: '["https://cdn.example.com/phone.png"]' }],
  }]);
  const { container } = render(<ProfilePartnerships profile={{ user_id: 'person-1' }} />);

  const photo = await screen.findByAltText('Phone');
  expect(photo.closest('.relative')!.className).toMatch(/\baspect-square\b/);
  const logo = container.querySelector('img[alt=""]')!;
  expect(logo.closest('.relative')!.className).toMatch(/\bw-10 h-10\b/);
});
