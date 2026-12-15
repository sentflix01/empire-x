/**
 * Agriculture & Farming on the website (audit note/2026-12-10-agriculture-farming-audit,
 * F-002 to F-011; owner decisions 10 Dec 2026), builder A: selling by a unit
 * with decimals and a minimum, the season, a pick-up or delivery day and
 * repeat orders; export lots with a sample or an offer; animals for sale with
 * a question or a viewing; "Ask before buying" with a registration number;
 * vet visits and field facts on bookings and quotes; and the owner's Orders.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import { addisDay, farmLines, fieldReady, itemRules } from '@/lib/agriculture';
import { farmNoBuy, sectionItemBuyPayload } from '@/lib/sectionItemPurchase';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import QuoteRequestForm from '@/components/professional/QuoteRequestForm';
import PurchaseModal from '@/components/checkout/PurchaseModal';
import AnimalsSection from '@/components/agriculture/AnimalsSection';
import FarmLines from '@/components/agriculture/FarmLines';
import JobLines from '@/components/construction/JobLines';
import RequestPricing from '@/components/orders/RequestPricing';
import SectionRenderer, { siteExportLots } from '@/components/showroom/SectionRenderer';

const SITE = '00000000-0000-4000-8000-000000000001';
const contact = () => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
};

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockResolvedValue({ data: { payment_accounts: [{ id: 'a1', method: 'bank', provider_name: 'CBE', account_name: 'Abebe Farm', account_number: '1000123456789', instructions: null }] } });
  http.post.mockResolvedValue({ data: { access_token: 'tok', payment_accounts: [] } });
});

describe('item rules', () => {
  it('reads the unit, minimum and season, and which items have no Buy button', () => {
    expect(itemRules({ unit: 'kg', minOrder: '50', availability: 'now' })).toMatchObject({ unit: 'kg', minOrder: 50, availability: 'now' });
    expect(itemRules({ unit: 'litres', minOrder: '5' })).toMatchObject({ unit: null, minOrder: null });
    expect(itemRules({ availability: 'preorder' }).availability).toBe('now'); // a pre-order needs its date
    expect(farmNoBuy({ availability: 'soldout' })).toBe('soldout');
    expect(farmNoBuy({ askFirst: true })).toBe('askFirst');
    expect(farmNoBuy({ exportLot: true, askFirst: true })).toBe('exportLot');
    expect(sectionItemBuyPayload({ name: 'Teff', price: '9,500 ETB', askFirst: true })).toBeNull();
    expect(sectionItemBuyPayload({ name: 'Teff', price: '9,500 ETB', unit: 'quintal', minOrder: '1' })?.farm).toMatchObject({ unit: 'quintal', minOrder: '1' });
    expect(sectionItemBuyPayload({ name: 'Bread', price: '120 ETB' })?.farm).toBeUndefined();
  });
});

describe('ordering by a unit (F-002 to F-005)', () => {
  const open = (farm: Record<string, unknown>) => render(
    <PurchaseModal item={{ title: 'White teff', listed_price: '9,500 ETB', farm }} seller={{ user_id: 'u1' }} showroomId={SITE} onClose={() => {}} />,
  );

  it('takes 2.5 quintals, enforces the minimum and sends the amount', async () => {
    open({ unit: 'quintal', minOrder: '1' });
    expect(await screen.findByLabelText('How many quintals')).toHaveValue(1);
    expect(screen.getByText(/per quintal before you pay/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('How many quintals'), { target: { value: '0.5' } });
    expect(screen.getByRole('alert')).toHaveTextContent('The minimum order is 1 quintal');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('How many quintals'), { target: { value: '2.5' } });
    fireEvent.click(screen.getByLabelText('Delivery'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    contact();
    // Delivery needs an address (seventh review).
    expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Delivery address'), { target: { value: 'Bole, near Edna Mall' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/requests', expect.objectContaining({ item_title: 'White teff', amount: 2.5, order_method: 'delivery', delivery_address: 'Bole, near Edna Mall' })));
    expect(http.post.mock.calls[0][1].quantity).toBeUndefined();
  });

  it('takes amounts like 1.1 kg that floating point gets wrong; refuses over 100,000 and days out of range', async () => {
    open({ unit: 'kg' });
    for (const v of ['1.1', '2.55', '4.35']) {
      fireEvent.change(await screen.findByLabelText('How many kg'), { target: { value: v } });
      expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    }
    fireEvent.change(screen.getByLabelText('How many kg'), { target: { value: '100001' } });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('How many kg'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Day (optional)'), { target: { value: addisDay(90) } });
    expect(screen.getByText(/Choose a day from/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('a whole unit refuses part amounts', async () => {
    open({ unit: 'tray' });
    fireEvent.change(await screen.findByLabelText('How many trays'), { target: { value: '2.5' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number of trays');
  });

  it('a pre-order starts its days at the season date', async () => {
    const from = addisDay(30);
    open({ unit: 'kg', availability: 'preorder', availableFrom: from });
    expect(await screen.findByTestId('farm-preorder')).toHaveTextContent('Pre-order: available from');
    expect(screen.getByLabelText('Day (from the pre-order date)')).toHaveAttribute('min', from);
  });

  it('repeats every week for 4 weeks, which needs the first day', async () => {
    open({ unit: 'kg', repeatable: true });
    fireEvent.click(await screen.findByLabelText('Repeat this order'));
    expect(screen.getByText(/4 deliveries/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: addisDay(2) } });
    fireEvent.change(screen.getByLabelText('Every'), { target: { value: 'day' } });
    fireEvent.change(screen.getByLabelText('For how many weeks'), { target: { value: '2' } });
    expect(screen.getByText(/14 deliveries/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    contact();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/requests', expect.objectContaining({ order_day: addisDay(2), repeat: { every: 'day', weeks: 2 } })));
  });

  it('an item that cannot repeat offers no repeat', async () => {
    open({ unit: 'kg' });
    await screen.findByLabelText('How many kg');
    expect(screen.queryByTestId('farm-repeat')).toBeNull();
  });
});

describe('cards on the site (F-002 to F-006, F-009)', () => {
  const biz = { business_name: 'Abebe Farm', business_type: 'Coffee Farm', business_contact_phone: '+251911000111' };
  const show = (items: Record<string, unknown>[], type = 'Coffee Farm') => render(
    <SectionRenderer section={{ type: 'items', items } as never} sectionIndex={0} profile={{ ...biz, business_type: type }} showroomId={SITE} onBuy={() => {}} />,
  );

  it('shows the unit, minimum, season and registration', () => {
    show([
      { name: 'Eggs', price: '360 ETB', unit: 'tray', minOrder: '2' },
      { name: 'Mangoes', price: '80 ETB', unit: 'kg', availability: 'soldout' },
      { name: 'Insecticide 1 L', price: '1,200 ETB', registrationNo: 'MoA/REG/1234' },
    ], 'Agri Supplies');
    expect(screen.getAllByTestId('farm-unit').map((n) => n.textContent)).toEqual(['per tray · Minimum 2 trays', 'per kg']);
    expect(screen.getByTestId('farm-availability')).toHaveTextContent('Sold out for now');
    expect(screen.getByTestId('farm-registration')).toHaveTextContent('Registration no. MoA/REG/1234');
    // Eggs and the insecticide can be ordered; the sold-out mangoes cannot.
    expect(screen.getAllByRole('button', { name: /Buy|Request/ })).toHaveLength(2);
  });

  it('an export lot shows its facts and sends a sample request, not Buy', async () => {
    show([{ name: 'Yirgacheffe G1 washed', price: 'Ask', exportLot: true, origin: 'Gedeb, Yirgacheffe', process: 'Washed', grade: 'Grade 1', bags: '120', score: '87.5' }]);
    expect(screen.getByTestId('farm-lot')).toHaveTextContent('Gedeb, Yirgacheffe · Washed · Grade 1 · 120 bags · Score 87.5');
    expect(screen.queryByRole('button', { name: /Buy/ })).toBeNull();
    fireEvent.click(screen.getByTestId('lot-sample'));
    fireEvent.change(screen.getByLabelText('Country it goes to'), { target: { value: 'Germany' } });
    fireEvent.change(screen.getByLabelText('Terms (optional)'), { target: { value: 'FOB' } });
    contact();
    fireEvent.click(screen.getByRole('button', { name: 'Request a sample' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/lot-request', expect.objectContaining({
      showroom_id: SITE, lot: 'Yirgacheffe G1 washed', kind: 'sample', amount: 1, unit: 'kg', destination_country: 'Germany', incoterm: 'FOB',
    })));
    expect(await screen.findByTestId('lot-request-sent')).toBeInTheDocument();
  });

  it('"Ask before buying" sends a question instead of an order', async () => {
    show([{ name: 'Herbicide 1 L', price: '900 ETB', askFirst: true, registrationNo: 'MoA/REG/77' }], 'Agrochemical Supplier');
    expect(screen.queryByRole('button', { name: /Buy/ })).toBeNull();
    fireEvent.click(screen.getByTestId('ask-first'));
    contact();
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'For teff, 2 hectares?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send question' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/item-enquiry', expect.objectContaining({ item: 'Herbicide 1 L', kind: 'question', message: 'For teff, 2 hectares?' })));
  });

  it('an emergency vet service says Call', () => {
    render(<SectionRenderer section={{ type: 'services', services: [{ name: 'Emergency farm visit (24/7)', price: 'From 1,500 ETB' }, { name: 'Vaccination day', price: 'From 50 ETB' }] } as never}
      sectionIndex={0} profile={{ ...biz, business_type: 'Veterinary Services' }} phoneNumber="+251911000111" onBuy={() => {}} />);
    expect(screen.getAllByTestId('service-call')).toHaveLength(1);
  });
});

describe('animals for sale (F-008)', () => {
  it('shows the facts and asks for a viewing, never a shop order', async () => {
    render(<AnimalsSection sectionIndex={0} title="Animals" showroomId={SITE} themeColor="#0a5" animals={[
      { name: 'Borana bull', breed: 'Borana', age: '3 years', sex: 'Male', weight: '450 kg', vaccinated: 'Anthrax, LSD', price: '120,000 ETB' },
    ]} />);
    expect(screen.getByTestId('animal-facts')).toHaveTextContent('Borana · 3 years · Male · 450 kg');
    expect(screen.getByTestId('animal-vaccinated')).toHaveTextContent('Anthrax, LSD');
    expect(screen.queryByRole('button', { name: /Buy/ })).toBeNull();
    fireEvent.click(screen.getByTestId('animal-viewing'));
    contact();
    fireEvent.click(screen.getByRole('button', { name: 'Ask for a viewing' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/animal-enquiry', expect.objectContaining({ animal: 'Borana bull', kind: 'viewing', preferred_date: addisDay(1) })));
    expect(await screen.findByTestId('farm-enquiry-sent')).toBeInTheDocument();
  });
});

describe('vet visits and field facts on bookings (F-007, F-011)', () => {
  const svc = { id: 's1', business_id: 'b1', name: 'Farm visit', description: null, duration_minutes: 60, buffer_minutes: 0, price: 800, currency: 'ETB', capacity: 1, active: true };
  const open = async (type: string) => {
    http.get.mockResolvedValue({ data: { slots: [{ starts_at: '2026-12-14T06:30:00.000Z', ends_at: '2026-12-14T07:30:00.000Z' }] } });
    render(<AppointmentSheet businessId="b1" services={[svc]} businessType={type} onClose={() => {}} />);
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    contact();
  };

  it('a vet asks the animals, how many, the problem and the area', async () => {
    await open('Veterinary Services');
    const book = screen.getByRole('button', { name: 'Book this time' });
    expect(book).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Animals'), { target: { value: 'Cattle' } });
    fireEvent.change(screen.getByLabelText('How many'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('What is wrong?'), { target: { value: 'Not eating' } });
    fireEvent.change(screen.getByLabelText('Area, kebele or woreda'), { target: { value: "Ada'a" } });
    fireEvent.click(screen.getByLabelText('It is urgent'));
    fireEvent.click(book);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({
      animal: 'Cattle', animals_count: 2, problem: 'Not eating', area: "Ada'a", urgent: true,
    })));
  });

  it('a soil test asks the crop; a salon asks none of it', async () => {
    await open('Soil Testing');
    expect(screen.getByRole('button', { name: 'Book this time' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'Wheat' } });
    fireEvent.change(screen.getByLabelText('Hectares (optional)'), { target: { value: '1.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ crop: 'Wheat', hectares: 1.5 })));
    cleanup();
    await open('Hair Salon');
    expect(screen.queryByTestId('vet-fields')).toBeNull();
    expect(screen.queryByTestId('field-fields')).toBeNull();
  });
});

describe('export and field-work quotes (F-006, F-010)', () => {
  const basics = () => {
    fireEvent.change(screen.getByLabelText('What do you need?'), { target: { value: 'Green coffee' } });
    fireEvent.change(screen.getByLabelText('Tell us a little more'), { target: { value: 'For our roastery' } });
    contact();
  };
  it('an exporter asks the quantity, unit, country and terms', async () => {
    render(<QuoteRequestForm showroomId={SITE} businessType="Coffee Farm" idPrefix="q" />);
    basics();
    const send = screen.getByRole('button', { name: 'Send request' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '320' } });
    fireEvent.change(screen.getByLabelText('Country it goes to'), { target: { value: 'Japan' } });
    fireEvent.change(screen.getByLabelText('Terms (optional)'), { target: { value: 'CIF' } });
    fireEvent.click(send);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/quote-request', expect.objectContaining({
      amount: 320, unit: 'bag (60 kg)', destination_country: 'Japan', incoterm: 'CIF',
    })));
  });
  it('an exporter picks one of the site\'s lots', async () => {
    const lots = siteExportLots([{ type: 'hero' }, { type: 'items', items: [{ name: 'Yirgacheffe Grade 1', exportLot: true }, { name: 'Roasted beans 1 kg' }] }]);
    expect(lots).toEqual(['Yirgacheffe Grade 1']);
    render(<QuoteRequestForm showroomId={SITE} businessType="Coffee Farm" lots={lots} idPrefix="l" />);
    basics();
    fireEvent.change(screen.getByLabelText('Lot (optional)'), { target: { value: 'Yirgacheffe Grade 1' } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('Country it goes to'), { target: { value: 'Germany' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/quote-request', expect.objectContaining({ lot: 'Yirgacheffe Grade 1', amount: 40 })));
  });
  it('a tractor hire asks the hectares and the area', async () => {
    render(<QuoteRequestForm showroomId={SITE} businessType="Farm Machinery" idPrefix="m" />);
    basics();
    const send = screen.getByRole('button', { name: 'Send request' });
    fireEvent.change(screen.getByLabelText('Hectares'), { target: { value: '4' } });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Where: area, kebele or woreda'), { target: { value: 'Bishoftu' } });
    fireEvent.click(send);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/quote-request', expect.objectContaining({ hectares: 4, area: 'Bishoftu' })));
  });
});

describe('seventh review (2026-12-10)', () => {
  it('no Buy for ask-first, sold-out and lots even when linked to a product; with the flags off they sell as before', () => {
    const PRODUCT = '11111111-1111-4111-8111-111111111111';
    expect(sectionItemBuyPayload({ name: 'Herbicide 1 L', price: '900 ETB', askFirst: true, product_id: PRODUCT })).toBeNull();
    expect(sectionItemBuyPayload({ name: 'Lot 7', price: '900 ETB', exportLot: true, product_id: PRODUCT })).toBeNull();
    const off = { units: false, repeats: false, lots: false };
    expect(sectionItemBuyPayload({ name: 'Herbicide 1 L', price: '900 ETB', askFirst: true }, 'Item', off)).toMatchObject({ title: 'Herbicide 1 L' });
    expect(sectionItemBuyPayload({ name: 'Milk', price: '85 ETB', unit: 'litre', repeatable: true }, 'Item', off)?.farm).toBeUndefined();
    expect(sectionItemBuyPayload({ name: 'Milk', price: '85 ETB', unit: 'litre', repeatable: true }, 'Item', { units: true, repeats: false, lots: true })?.farm).toEqual(
      expect.not.objectContaining({ repeatable: true }));
  });
  it('a property enquiry still shows its details in Orders', () => {
    render(<JobLines details={{ enquiry: 'visit', unit: 'Block B 3-bed' }} />);
    expect(screen.getByText('Wants a site visit to Block B 3-bed')).toBeInTheDocument();
  });
  it('hectares like 1.1 are accepted', () => {
    expect(fieldReady({ crop: 'Wheat', hectares: '1.1', area: '' }, 'visit')).toBe(true);
    expect(fieldReady({ crop: 'Wheat', hectares: '1.111', area: '' }, 'visit')).toBe(false);
  });
});

describe('the owner\'s Orders', () => {
  it('lists the farm details once, not as a building job', () => {
    const d = { amount: 2.5, unit: 'quintal', order_method: 'delivery', order_day: '2026-12-20', repeat_every: 'week', repeat_weeks: 4, deliveries: 4 };
    expect(farmLines(d)).toEqual(['Amount: 2.5 quintals', 'Repeat: every week for 4 weeks (4 deliveries)', 'Delivery: 20 Dec 2026']);
    render(<><FarmLines details={{ ...d, area: 'Bole', urgent: true }} /><JobLines details={{ ...d, area: 'Bole', urgent: true }} /></>);
    expect(screen.getAllByText('Urgent')).toHaveLength(1);
    expect(screen.queryByTestId('job-details')).toBeNull();
  });
  it('prices per unit and totals amount × deliveries, as the server does', () => {
    render(<RequestPricing order={{ id: 'o1', quantity: 3, amount: 2.5, unit: 'quintal', deliveries: 4 }} onUpdated={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText('Price per quintal (ETB)'), { target: { value: '9500' } });
    expect(screen.getByText('Total 95,000 ETB')).toBeInTheDocument();
  });
});
