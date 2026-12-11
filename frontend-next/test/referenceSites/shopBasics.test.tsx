/**
 * Reference-sites review (note/2026-12-10-reference-sites-review), builder A:
 * what every reference shop has — a photo of each product, every branch with
 * Call and Directions, and sizes or colours picked before ordering.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
const flagsOff = new Set<string>();
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (name: string) => !flagsOff.has(name) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import { itemChoiceLists } from '@/lib/itemChoices';
import { sectionItemBuyPayload } from '@/lib/sectionItemPurchase';
import PurchaseModal from '@/components/checkout/PurchaseModal';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import BuilderForm from '@/components/showroom/BuilderForm';

const SITE = '00000000-0000-4000-8000-000000000001';
const biz = { business_name: 'Selam Fashion', business_type: 'Fashion & Clothing Store', business_contact_phone: '+251911000111' };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockResolvedValue({ data: { payment_accounts: [{ id: 'a1', method: 'bank', provider_name: 'CBE', account_name: 'Selam', account_number: '1000123456789', instructions: null }] } });
  http.post.mockResolvedValue({ data: { access_token: 'tok', payment_accounts: [] } });
});

describe('photos on cards', () => {
  it('shows the photo of an item and of a service', () => {
    render(<SectionRenderer section={{ type: 'items', items: [{ name: 'Linen shirt', price: '1,900 ETB', photo: 'https://example.test/shirt.jpg' }, { name: 'Scarf', price: '850 ETB' }] } as never}
      sectionIndex={0} profile={biz} showroomId={SITE} onBuy={() => {}} />);
    expect(screen.getByAltText('Linen shirt')).toBeTruthy();
    expect(screen.queryByAltText('Scarf')).toBeNull();
    cleanup();
    render(<SectionRenderer section={{ type: 'services', services: [{ name: 'Alterations', price: 'From 200 ETB', photo: 'https://example.test/sew.jpg' }] } as never}
      sectionIndex={0} profile={biz} showroomId={SITE} onBuy={() => {}} />);
    expect(screen.getByAltText('Alterations')).toBeTruthy();
  });
});

describe('our branches', () => {
  it('lists each branch with Call and Directions, and skips empty rows', () => {
    render(<SectionRenderer section={{ type: 'branches', branchesTitle: 'Our branches', branches: [
      { name: 'Bole branch', address: 'Bole Road, near Edna Mall', hours: 'Mon–Sat 8:00–20:00', phone: '+251 91 234 5678', services: 'Tailoring' },
      { name: 'Piassa branch', address: 'Piassa' },
      { name: '', address: '' },
    ] } as never} sectionIndex={0} profile={biz} showroomId={SITE} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Tailoring')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /^Call$/ })[0].getAttribute('href')).toBe('tel:+251912345678');
    const dir = screen.getAllByRole('link').find((l) => l.textContent === 'Directions to Bole branch')!;
    expect(dir.getAttribute('href')).toContain(encodeURIComponent('Bole Road, near Edna Mall'));
    expect(screen.getAllByRole('link', { name: /Directions/ })).toHaveLength(2);
  });
});

describe('sizes and colours', () => {
  const shirt = { name: 'Linen shirt', price: '1,900 ETB', optionsLabel: 'Size', options: 'S, M, L', options2Label: 'Colour', options2: 'Black, Navy' };

  it('the card passes the lists to the order dialog', () => {
    expect(itemChoiceLists(shirt)).toHaveLength(2);
    expect(sectionItemBuyPayload(shirt)?.choices).toEqual([{ label: 'Size', values: ['S', 'M', 'L'] }, { label: 'Colour', values: ['Black', 'Navy'] }]);
    expect(sectionItemBuyPayload({ name: 'Scarf', price: '850 ETB' })?.choices).toBeUndefined();
  });

  it('asks one of each before Continue and sends the picks', async () => {
    const buy = sectionItemBuyPayload(shirt)!;
    render(<PurchaseModal item={buy} seller={{ user_id: 'u1' }} showroomId={SITE} onClose={() => {}} />);
    const next = await screen.findByRole('button', { name: 'Continue' });
    expect((next as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'M' }));
    expect((next as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Navy' }));
    expect((next as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(next);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Send request|Place order|Request/ }));
    await waitFor(() => expect(http.post).toHaveBeenCalled());
    expect(http.post.mock.calls[0][1]).toMatchObject({ item_title: 'Linen shirt', choices: { Size: 'M', Colour: 'Navy' } });
  });
});

describe('choices in the Studio', () => {
  it('points to the product for an item linked to one, where typed choices would be ignored', () => {
    render(<BuilderForm activeSections={['items']} onChange={() => {}}
      formData={{ items: [{ name: 'Linked shirt', price: '1,900 ETB', product_id: SITE }, { name: 'Linen shirt', price: '1,900 ETB' }] }} />);
    expect(screen.getAllByTestId('item-group-choices')).toHaveLength(2);
    expect(screen.getAllByTestId('choices-on-product')).toHaveLength(1);
  });
});

describe('price per size (owner decision 11 Dec 2026)', () => {
  const paint = { name: 'Interior emulsion', price: 'From 1,100 ETB', optionsLabel: 'Size', options: '4 L, 20 L', optionPrices: { '4 L': '1,100 ETB', '20 L': '4,800 ETB' } };

  it('the card lists the price of each size', () => {
    render(<SectionRenderer section={{ type: 'items', items: [paint] } as never} sectionIndex={0} profile={biz as never} />);
    expect(screen.getByTestId('choice-prices').textContent).toBe('4 L: 1,100 ETB · 20 L: 4,800 ETB');
  });

  it('the order dialog shows the price of the size picked', async () => {
    render(<PurchaseModal item={sectionItemBuyPayload(paint)!} seller={{ user_id: 'u1' }} showroomId={SITE} onClose={() => {}} />);
    await screen.findByRole('button', { name: 'Continue' });
    expect(screen.getByTestId('request-listed').textContent).toContain('Listed: From 1,100 ETB');
    fireEvent.click(screen.getByRole('radio', { name: '20 L' }));
    expect(screen.getByTestId('request-listed').textContent).toContain('Listed: 4,800 ETB');
  });

  it('the Studio offers a price box for each size and keeps only listed sizes', () => {
    const onChange = vi.fn();
    render(<BuilderForm activeSections={['items']} onChange={onChange}
      formData={{ items: [{ ...paint, optionPrices: { '4 L': '1,100 ETB', '50 L': '9,000 ETB' } }] }} />);
    const field = screen.getByTestId('choice-prices-field');
    expect(field.textContent).toContain('Price for each size');
    fireEvent.change(screen.getByLabelText('20 L'), { target: { value: '4,800 ETB' } });
    const items = onChange.mock.calls.at(-1)![1] ?? onChange.mock.calls.at(-1)![0];
    expect(JSON.stringify(items)).toContain('"optionPrices":{"4 L":"1,100 ETB","20 L":"4,800 ETB"}');
  });

  // Ninth review (11 Dec 2026).
  it('an item priced only per size can still be ordered, from its lowest size price', () => {
    const buy = sectionItemBuyPayload({ ...paint, price: '' })!;
    expect(buy).not.toBeNull();
    expect(buy.price).toBe(1100);
    expect(buy.listed_price).toBe('');
    expect(sectionItemBuyPayload({ ...paint, price: 'Get Quote' })).toBeNull();
  });

  it('the card hides size prices while choices are switched off', () => {
    flagsOff.add('item-choices');
    try {
      render(<SectionRenderer section={{ type: 'items', items: [paint] } as never} sectionIndex={0} profile={biz as never} />);
      expect(screen.queryByTestId('choice-prices')).toBeNull();
    } finally { flagsOff.delete('item-choices'); }
  });

  it('the Studio shows a price saved under another case of the size', () => {
    render(<BuilderForm activeSections={['items']} onChange={vi.fn()}
      formData={{ items: [{ ...paint, optionPrices: { '4 l': '1,100 ETB' } }] }} />);
    expect((screen.getByLabelText('4 L') as HTMLInputElement).value).toBe('1,100 ETB');
  });
});
