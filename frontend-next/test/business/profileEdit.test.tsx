/**
 * Edit on the business profile (owner, 31 Dec 2026): only profile details,
 * nothing of the website, payments, delivery or deletion, and saving sends
 * neither the website's template nor its sections.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: api }));
const biz = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/entities', () => ({ entities: { Business: biz, UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() } } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ refreshHasBusiness: vi.fn(), user: { id: 'u1' } }) }));
const nav = vi.hoisted(() => ({ query: '', replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, back: vi.fn(), replace: nav.replace }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock('@/components/map/DynamicMap', () => ({ withNoSSR: () => () => null }));
vi.mock('@/components/ui/ImageUpload', () => ({ default: () => null }));
vi.mock('@/components/business/PaymentAccountsManager', () => ({ default: () => <p>payment accounts</p> }));
vi.mock('@/components/business/DeliveryOptionsManager', () => ({ default: () => <p>delivery options</p> }));
vi.mock('@/components/appointments/AppointmentSetupManager', () => ({ default: () => null }));
vi.mock('@/components/gifts/GiftManager', () => ({ default: () => null }));
vi.mock('@/components/business/DeleteBusinessSection', () => ({ default: () => <p>delete business</p> }));

import BusinessCreatePage from '@/views/BusinessCreate';

const DETAILS = '/api/businesses/b1/details';
beforeEach(() => {
  vi.clearAllMocks();
  biz.get.mockResolvedValue({ id: 'b1', owner_id: 'u1', business_name: 'Abebe Coffee', business_category: 'shop', business_main_category: 'Business & Commerce', business_template: 'layout_x', business_sections: '[]', business_hours: null });
  biz.update.mockResolvedValue({ id: 'b1' });
  api.put.mockResolvedValue({ data: {} });
  api.get.mockImplementation(async (url: string) => (url === DETAILS ? { data: { telegram: 'abebe', tin: '0012345678', show_license: true } }
    : url.startsWith('/api/flags/') ? { data: { enabled_for_user: true } } : { data: [] }));
});
const save = async () => { await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Update Business' })); }); };

describe('Edit from the business profile', () => {
  beforeEach(() => { nav.query = 'id=b1&from=profile'; });

  it('shows profile details and nothing of the website, payments, delivery or deletion', async () => {
    render(<BusinessCreatePage />);
    await waitFor(() => expect(screen.getByLabelText('Telegram')).toHaveValue('abebe'));
    expect(screen.getByLabelText('Tax number (TIN)')).toHaveValue('0012345678');
    expect(screen.getByLabelText('Show registration and license details to customers')).toBeChecked();
    expect(screen.getByLabelText('Returns and refunds')).toBeInTheDocument();
    expect(screen.queryByLabelText('Pickup address (private)')).toBeNull();
    for (const gone of ['payment accounts', 'delivery options', 'delete business', 'Website Template', 'Website template']) expect(screen.queryByText(gone)).toBeNull();
  });

  it('saves the details and the business without its website, then returns to the profile', async () => {
    render(<BusinessCreatePage />);
    await waitFor(() => expect(screen.getByLabelText('Telegram')).toHaveValue('abebe'));
    fireEvent.change(screen.getByLabelText('WhatsApp'), { target: { value: '0911223344' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these hours' }));
    await save();
    expect(api.put).toHaveBeenCalledWith(DETAILS, expect.objectContaining({ whatsapp: '0911223344', telegram: 'abebe' }));
    const sent = biz.update.mock.calls[0][1];
    expect(sent).not.toHaveProperty('business_sections');
    expect(sent).not.toHaveProperty('business_template');
    expect(sent).not.toHaveProperty('pickup_address');
    expect(JSON.parse(sent.business_hours)).toHaveLength(7);
    expect(nav.replace).toHaveBeenCalledWith('/profile?view=business&business=b1');
  });

  it('does not send hours the owner did not change', async () => {
    biz.get.mockResolvedValue({ id: 'b1', owner_id: 'u1', business_name: 'Abebe Coffee', business_category: 'shop', business_main_category: 'Business & Commerce', business_hours: 'Every day' });
    render(<BusinessCreatePage />);
    await waitFor(() => expect(screen.getByLabelText('Telegram')).toHaveValue('abebe'));
    await save();
    expect(biz.update.mock.calls[0][1]).not.toHaveProperty('business_hours');
  });

  it('marks the box the server refused and saves nothing else', async () => {
    api.put.mockRejectedValue({ status: 422, error: 'A tax number (TIN) has 10 digits', fields: [{ field: 'tin', message: 'x' }] });
    render(<BusinessCreatePage />);
    await waitFor(() => expect(screen.getByLabelText('Telegram')).toHaveValue('abebe'));
    await save();
    expect(screen.getByLabelText('Tax number (TIN)')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Tax number (TIN)')).toHaveFocus();
    expect(biz.update).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
  });
});

it('keeps the full form in My business', async () => {
  nav.query = 'id=b1';
  render(<BusinessCreatePage />);
  expect(await screen.findByText('delete business')).toBeInTheDocument();
  expect(screen.getByText('payment accounts')).toBeInTheDocument();
  expect(screen.queryByLabelText('Tax number (TIN)')).toBeNull();
  expect(screen.getByRole('link', { name: /Edit opening hours/ })).toHaveAttribute('href', '/business/edit?id=b1&from=profile');
  await save();
  expect(api.put).not.toHaveBeenCalled();
  expect(biz.update.mock.calls[0][1]).toHaveProperty('business_sections');
});
