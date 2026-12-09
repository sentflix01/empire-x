/**
 * Professional Services on the website (audit note/2026-12-05-professional-services-audit,
 * F-002 to F-005, F-009), builder A: the guest quote request, "Apply" on job
 * cards with no CV upload, the meeting choice and confidentiality note on
 * bookings, "Choose package" keeping the period, licence numbers, and what
 * the owner sees in Orders.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
const flags = vi.hoisted(() => ({ off: new Set<string>() }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (route: string) => !flags.off.has(route) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import '@/lib/i18n';
import QuoteRequestSection from '@/components/professional/QuoteRequestSection';
import QuoteRequestForm from '@/components/professional/QuoteRequestForm';
import ProSheet from '@/components/professional/ProSheet';
import JobApplyButton from '@/components/professional/JobApplyButton';
import BookingSectionAction from '@/components/appointments/BookingSectionAction';
import RequestPricing from '@/components/orders/RequestPricing';
import OrderNotes from '@/components/orders/OrderNotes';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import { planBuyPayload } from '@/lib/sectionItemPurchase';
import { __resetBookableServicesCache } from '@/lib/useBookableServices';
import { SECTION_TYPES } from '@/lib/builderSections';

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset(); __resetBookableServicesCache(); flags.off.clear();
  http.get.mockResolvedValue({ data: {} });
  http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' } } });
});

const fill = (root: HTMLElement, label: string | RegExp, value: string) => fireEvent.change(within(root).getByLabelText(label), { target: { value } });

describe('quote request (F-002)', () => {
  it('a guest sends what they need, a budget and a deadline, with no account', async () => {
    render(<QuoteRequestSection showroomId="site1" businessType="Graphic Design" title="Start a project" services={['Logo', 'Brand book']} themeColor="#1e3a8a" sectionIndex={2} />);
    const form = screen.getByTestId('quote-request-form');
    expect(screen.queryByTestId('confidential-note')).toBeNull();
    const send = within(form).getByRole('button', { name: 'Send request' });
    expect(send).toBeDisabled();
    fill(form, 'What do you need?', 'Logo');
    fill(form, 'Tell us a little more', 'A logo for a coffee brand');
    fill(form, 'Budget (optional)', '10,000 – 50,000 ETB');
    fill(form, 'Needed by (optional)', '2027-02-01');
    fill(form, 'Name', 'Hana');
    fill(form, 'Phone', '+251911000111');
    fill(form, 'Email', 'hana@example.test');
    expect(within(form).getByLabelText('Phone')).toHaveAttribute('placeholder', '+251 9 12 34 56 78');
    fireEvent.click(send);
    expect(await screen.findByText('Request sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/quote-request', {
      showroom_id: 'site1', service: 'Logo', details: 'A logo for a coffee brand', budget: '10,000 – 50,000 ETB', needed_by: '2027-02-01',
      buyer_name: 'Hana', buyer_phone: '+251911000111', buyer_email: 'hana@example.test',
    });
    expect(screen.getByRole('link', { name: 'See your request' })).toHaveAttribute('href', '/order/tok');
  });

  it('legal and financial types ask not to send confidential details yet (F-003)', () => {
    render(<QuoteRequestForm showroomId="site1" businessType="Law Firm" idPrefix="q" />);
    expect(screen.getByTestId('confidential-note')).toHaveTextContent("don't send confidential details yet");
    expect(screen.getByLabelText('Tell us a little more')).toHaveAttribute('aria-describedby', 'q-confidential');
  });

  it('never sends from the Studio preview', () => {
    render(<QuoteRequestSection showroomId={null} title="Request a quote" themeColor="#111" sectionIndex={1} preview />);
    expect(screen.getByRole('button', { name: 'Send request (works once published)' })).toBeDisabled();
  });
});

describe('job applications (F-005)', () => {
  it('Apply opens a dialog with no CV upload; only https links are accepted', async () => {
    render(<JobApplyButton showroomId="site1" jobTitle="Accountant" businessName="TalentLink" themeColor="#0f766e" />);
    fireEvent.click(screen.getByRole('button', { name: 'Apply for Accountant' }));
    const dlg = screen.getByRole('dialog', { name: 'Apply for Accountant' });
    expect(dlg.querySelector('input[type="file"]')).toBeNull();
    fill(dlg, 'Name', 'Abel');
    fill(dlg, 'Phone', '+251911000222');
    fill(dlg, 'Email', 'abel@example.test');
    fill(dlg, 'Link to your work or profile (optional)', 'http://example.test/me');
    expect(within(dlg).getByText('Use a link that starts with https://')).toBeInTheDocument();
    expect(within(dlg).getByRole('button', { name: 'Send application' })).toBeDisabled();
    fill(dlg, 'Link to your work or profile (optional)', 'https://example.test/me');
    fill(dlg, 'A few words about you (optional)', 'Five years in audit');
    fireEvent.click(within(dlg).getByRole('button', { name: 'Send application' }));
    expect(await within(dlg).findByText('Application sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/job-application', expect.objectContaining({ showroom_id: 'site1', job_title: 'Accountant', note: 'Five years in audit', link: 'https://example.test/me' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('consultation booking (F-003)', () => {
  const consult = { id: 's1', business_id: 'b1', name: 'Initial consultation', description: null, duration_minutes: 45, buffer_minutes: 0, price: 1500, currency: 'ETB', capacity: 1, active: true, meeting_modes: ['in_person', 'video'] };
  it('the client chooses how to meet; legal types get the confidentiality note instead of the medical one', async () => {
    http.get.mockImplementation(async (url: string) => (url.endsWith('/services')
      ? { data: { enabled: true, services: [consult] } }
      : { data: { slots: [{ starts_at: '2026-12-09T06:00:00.000Z', ends_at: '2026-12-09T06:45:00.000Z' }] } }));
    render(<BookingSectionAction businessId="b1" businessName="Abebe & Partners" businessType="Law Firm" label="Book a consultation" color="#1e3a8a" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    const slots = await screen.findByTestId('slot-list');
    fireEvent.click(slots.querySelectorAll('button')[0]);
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont).toBeDisabled();
    fireEvent.click(within(screen.getByTestId('meeting-modes')).getByLabelText('Video call'));
    expect(cont).toBeEnabled();
    fireEvent.click(cont);
    expect(screen.getByText(/Video call/)).toBeInTheDocument();
    expect(screen.getByTestId('confidential-note')).toHaveTextContent("don't send confidential details yet");
    expect(screen.queryByText(/medical details/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Client' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911000333' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'c@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ service_id: 's1', meeting_mode: 'video' })));
  });
  it('with the meeting_modes flag off the sheet asks no meeting question and sends none (review 5)', async () => {
    flags.off.add('meeting-modes');
    http.get.mockImplementation(async (url: string) => (url.endsWith('/services')
      ? { data: { enabled: true, services: [consult] } }
      : { data: { slots: [{ starts_at: '2026-12-09T06:00:00.000Z', ends_at: '2026-12-09T06:45:00.000Z' }] } }));
    render(<BookingSectionAction businessId="b1" businessName="Abebe & Partners" businessType="Law Firm" label="Book a consultation" color="#1e3a8a" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    const slots = await screen.findByTestId('slot-list');
    fireEvent.click(slots.querySelectorAll('button')[0]);
    expect(screen.queryByTestId('meeting-modes')).toBeNull();
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont).toBeEnabled();
    fireEvent.click(cont);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Client' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911000333' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'c@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await waitFor(() => expect(http.post).toHaveBeenCalled());
    expect(http.post.mock.calls[0][1]).not.toHaveProperty('meeting_mode');
  });
});

describe('dialog focus (review 5, WCAG 2.4.3)', () => {
  function Harness() {
    const [open, setOpen] = React.useState(false);
    return <>
      <button type="button" onClick={() => setOpen(true)}>Open sheet</button>
      {open && <ProSheet title="Request a quote" onClose={() => setOpen(false)}><input aria-label="Inside" /></ProSheet>}
    </>;
  }
  it('focus moves into the sheet on open and back to the opener on close', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open sheet' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });

  it('the booking sheet also takes focus when it opens', async () => {
    http.get.mockImplementation(async (url: string) => (url.endsWith('/services')
      ? { data: { enabled: true, services: [{ id: 's1', business_id: 'b1', name: 'Consultation', description: null, duration_minutes: 30, buffer_minutes: 0, price: 0, currency: 'ETB', capacity: 1, active: true }] } }
      : { data: { slots: [] } }));
    render(<BookingSectionAction businessId="b1" businessName="Firm" label="Book" color="#000" />);
    const opener = await screen.findByTestId('book-appointment');
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });
});

describe('packages and licences on the website (F-004, F-009)', () => {
  it('a package keeps its period in the request', () => {
    expect(planBuyPayload({ name: 'Bookkeeping', price: '3,000 ETB', period: '/month' })).toMatchObject({ title: 'Bookkeeping', listed_price: '3,000 ETB/month' });
    expect(planBuyPayload({ name: 'Audit', price: '25,000 ETB', period: 'per year' })).toMatchObject({ listed_price: '25,000 ETB per year' });
    expect(planBuyPayload({ name: 'Custom', price: 'Get Quote', period: '/month' })).toBeNull();
  });

  it('pricing says "Choose package" and licences show their number', () => {
    const onBuy = vi.fn();
    render(<>
      <SectionRenderer sectionIndex={0} section={{ type: 'pricing', pricingTitle: 'Packages', plans: [{ name: 'Bookkeeping', price: '3,000 ETB', period: '/month' }] }} onBuy={onBuy} />
      <SectionRenderer sectionIndex={1} section={{ type: 'certifications', certs: [{ name: 'Advocate licence', issuer: 'Federal Advocates Licensing', number: 'FA/1234/15' }] }} />
    </>);
    fireEvent.click(screen.getByRole('button', { name: 'Choose package' }));
    expect(onBuy).toHaveBeenCalledWith(expect.objectContaining({ listed_price: '3,000 ETB/month' }));
    expect(screen.getByText('Licence no. FA/1234/15')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buy Now' })).toBeNull();
  });

  it('the Studio lists a free "Request a quote" section and a licence number field', () => {
    const quote = SECTION_TYPES.find((t) => t.key === 'quote_request');
    expect(quote?.tier).toBe('freemium');
    const certs = SECTION_TYPES.find((t) => t.key === 'certifications');
    const repeater = certs?.fields.find((f) => f.key === 'certs');
    expect(repeater?.itemFields?.map((f) => f.key)).toContain('number');
  });
});

describe('what the owner sees in Orders (F-002, F-005)', () => {
  it('an application has no price box, only "Not taken forward"', async () => {
    const onUpdated = vi.fn();
    http.post.mockResolvedValue({ data: { order: { id: 'a1', status: 'cancelled' } } });
    render(<RequestPricing order={{ id: 'a1', quantity: 1, product_type: 'application' }} onUpdated={onUpdated} />);
    expect(screen.queryByRole('spinbutton')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not taken forward' }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/a1/decline-request', {});
  });

  it('the client note shows, with the https link opened safely', () => {
    render(<OrderNotes notes={'Five years in audit\nLink: https://example.test/me'} />);
    const link = screen.getByRole('link', { name: 'https://example.test/me' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(screen.getByTestId('order-notes')).toHaveTextContent('Five years in audit');
    render(<OrderNotes notes={'Link: javascript:alert(1)'} />);
    expect(screen.queryByRole('link', { name: /javascript/ })).toBeNull();
  });
});
