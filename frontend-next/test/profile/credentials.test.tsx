/** Certificates, awards and the readiness checklist (DECISIONS 2027-01-01). */
import React from 'react';
import '@/lib/i18n';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ fetchCredentials: vi.fn(), saveCredential: vi.fn(), deleteCredential: vi.fn() }));
vi.mock('@/lib/api/credentials', () => api);

import PersonAbout from '@/components/profile/PersonAbout';
import ReadinessChecklist, { readinessItems } from '@/components/profile/ReadinessChecklist';
import type { UserProfile } from '@/lib/api/entities';
import type { BusinessOverviewItem } from '@/lib/api/businessOverview';

const cert = { id: 'c1', kind: 'certificate', name: 'Hairdressing Level 2', issuer: 'TVET College', issued_year: 2021, valid_until: '2024-01-01', expired: true, credential_number: 'C-12', link: 'https://example.com/check' };
const show = (props: Partial<React.ComponentProps<typeof PersonAbout>> = {}, profile = {}) =>
  render(<PersonAbout profile={{ id: 'p', user_id: 'u1', ...profile } as UserProfile} signedIn isOwner={false} {...props} />);

beforeEach(() => { vi.clearAllMocks(); api.fetchCredentials.mockResolvedValue([cert]); });

describe('certificates and awards', () => {
  it('shows a visitor what there is, that it is not checked, and that it expired', async () => {
    show();
    expect(await screen.findByText('Hairdressing Level 2')).toBeInTheDocument();
    expect(screen.getByText(/Nodbusiness has not checked it/)).toBeInTheDocument();
    expect(screen.getByText(/^Expired on/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'example.com: check Hairdressing Level 2' })).toHaveAttribute('rel', expect.stringContaining('nofollow'));
    expect(screen.queryByText('Awards')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('asks for nothing without an account, and says so when loading fails', async () => {
    show({ signedIn: false }).unmount();
    expect(api.fetchCredentials).not.toHaveBeenCalled();
    api.fetchCredentials.mockRejectedValue(new Error('x'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByText('Nothing here yet.')).toBeNull();
  });

  it('lets the owner add one, and shows what to correct', async () => {
    api.fetchCredentials.mockResolvedValue([]);
    show({ isOwner: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Add award' }));
    expect(screen.queryByLabelText(/Certificate number/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Best salon' } });
    api.saveCredential.mockRejectedValueOnce({ response: { data: { error: 'x', fields: [{ field: 'issuer', message: 'x' }] } } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter who gave it.')).toBeInTheDocument();
    expect(screen.getByLabelText('Who gave it')).toHaveFocus();
    api.saveCredential.mockResolvedValueOnce({ ...cert, id: 'a1', kind: 'award', name: 'Best salon' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Best salon')).toBeInTheDocument();
    expect(api.saveCredential).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'award', name: 'Best salon' }), undefined);
  });

  it('removes one only after the owner confirms', async () => {
    api.deleteCredential.mockResolvedValue(undefined);
    show({ isOwner: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Hairdressing Level 2' }));
    expect(api.deleteCredential).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('Hairdressing Level 2')).toBeNull());
    expect(api.deleteCredential).toHaveBeenCalledWith('c1');
  });
});

it('shows education and experience as the edit form saves them, and as older profiles have them', () => {
  show({ signedIn: false }, {
    education: JSON.stringify([{ title: 'BA Accounting', org: 'AAU', period: '2015' }, { degree: 'Old degree', school: 'Old school' }]),
    experience: JSON.stringify([{ title: 'Stylist', org: 'Salon One' }, { title: 'Clerk', company: 'Old company' }]),
  });
  for (const text of ['BA Accounting', 'AAU', 'Old degree', 'Old school', 'Salon One', 'Old company']) expect(screen.getByText(text)).toBeInTheDocument();
});

describe('readiness checklist', () => {
  const ready = { seller_kind: 'registered', legal_name: true, tin: true, license: 'valid', phone: true, hours: true, return_policy: true } as const;
  const shop = (readiness: object = {}, rest = {}) => ({ id: 'b1', name: 'Toy Shop', on_map: true, website_state: 'live', readiness: { ...ready, ...readiness }, ...rest }) as unknown as BusinessOverviewItem;

  it('asks an individual seller for no company papers', () => {
    expect(readinessItems(shop({ seller_kind: 'individual' })).map((i) => i.key)).toEqual(['sellerKind', 'phone', 'map', 'hours', 'returnPolicy', 'website']);
  });

  it.each([['missing', 'license', '#business-license-number'], ['no_date', 'licenseDate', '#business-license-valid-until'], ['expired', 'licenseExpired', '#business-license-valid-until'], ['ends_soon', 'licenseSoon', '#business-license-valid-until']])(
    'a %s license is open, with the place to fix it', (license, key, hash) => {
      const item = readinessItems(shop({ license })).find((i) => i.key === key);
      expect(item).toMatchObject({ done: false, href: `/business/edit?id=b1&from=profile${hash}` });
    });

  it('counts what is done and links only what is missing; an older server shows nothing', () => {
    const { rerender, container } = render(<ReadinessChecklist businesses={[shop({ hours: false })]} verified />);
    expect(screen.getByText('8 of 9 done')).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Opening hours']);
    rerender(<ReadinessChecklist businesses={[shop({}, { readiness: undefined })]} verified />);
    expect(container).toBeEmptyDOMElement();
  });
});
