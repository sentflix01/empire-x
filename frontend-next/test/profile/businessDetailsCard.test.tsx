import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: api }));

import BusinessDetailsCard from '@/components/profile/BusinessDetailsCard';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import { DEFAULT_WEEK } from '@/lib/openingHours';

beforeEach(() => { api.get.mockReset(); });

describe('Business information on the profile', () => {
  it('shows links, hours, legal details marked as the owner\'s and expired, and the return policy', async () => {
    api.get.mockResolvedValue({ data: {
      whatsapp: '+251911223344', telegram: 'abebe', social_links: { facebook: 'https://facebook.com/abebe' }, seller_kind: 'registered',
      legal_name: 'Abebe Trading PLC', license_number: 'BL-77', license_valid_until: '2020-07-07', license_expired: true, return_policy: 'Within 7 days.' } });
    render(<BusinessDetailsCard businessId="b1" hours={DEFAULT_WEEK} />);
    expect(await screen.findByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/251911223344');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', 'https://t.me/abebe');
    expect(screen.getByRole('link', { name: 'Facebook' })).toBeInTheDocument();
    expect(screen.getByText('Monday')).toBeInTheDocument();
    expect(screen.getByText(/Provided by the owner/)).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Within 7 days.')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/api/businesses/b1/details?view=public');
  });

  it('shows nothing when the owner filled in nothing, or it cannot load', async () => {
    api.get.mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce(new Error('offline'));
    for (const id of ['b1', 'b2']) {
      const { container, unmount } = render(<BusinessDetailsCard businessId={id} hours={null} />);
      await waitFor(() => expect(api.get).toHaveBeenCalledWith(`/api/businesses/${id}/details?view=public`));
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});

it('speaks Amharic', async () => {
  api.get.mockResolvedValue({ data: { legal_name: 'Abebe Trading PLC', return_policy: 'Within 7 days.' } });
  await i18n.changeLanguage('am');
  try {
    render(<><BusinessDetailsCard businessId="b1" hours={null} /><VerifiedBadge type="personal" ofOwner /></>);
    expect(await screen.findByText('ሕጋዊ ዝርዝሮች')).toBeInTheDocument();
    expect(screen.getByText('በባለቤቱ የቀረበ። Nodbusiness አላረጋገጠውም።')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ባለቤቱ ተረጋግጠዋል' })).toBeInTheDocument();
  } finally { await i18n.changeLanguage('en'); }
});

it('says "Owner verified" beside a business name', () => {
  render(<><VerifiedBadge type="business" ofOwner /><VerifiedBadge type="personal" /></>);
  expect(screen.getByRole('img', { name: 'Owner verified' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Verified Person' })).toBeInTheDocument();
});
