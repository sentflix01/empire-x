/**
 * Construction & Trade on the website (audit note/2026-12-10-construction-trade-audit,
 * F-002 to F-010; owner decisions 10 Dec 2026), builder A: home-visit details on
 * bookings, project, solar and guard quotes, equipment hire, the Properties
 * section with enquiries, licence grade and "valid until", project facts,
 * tiles per box, areas served and Call for emergency services.
 * The type groups and lists match the server.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import fs from 'fs';
import path from 'path';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import * as construction from '@/lib/construction';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import BookingSheet from '@/components/rooms/BookingSheet';
import QuoteRequestForm from '@/components/professional/QuoteRequestForm';
import PropertiesSection from '@/components/construction/PropertiesSection';
import TileBoxes from '@/components/construction/TileBoxes';
import JobLines from '@/components/construction/JobLines';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import { addDays, todayDay } from '@/lib/roomDates';

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); });

describe('type groups and lists match the server (backend/lib/construction.ts)', () => {
  const server = fs.readFileSync(path.resolve(__dirname, '../../../backend/lib/construction.ts'), 'utf8');
  const listOf = (name: string) => {
    const m = new RegExp(`export const ${name} = (?:new Set\\()?\\[([^\\]]*)\\]`).exec(server);
    if (!m) throw new Error(`${name} not found on the server`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  };
  it.each(['HOME_VISIT_TYPES', 'CLEANING_TYPES', 'PROJECT_TYPES', 'SOLAR_TYPES', 'GUARD_TYPES', 'EMERGENCY_TYPES'] as const)('%s', (name) => {
    expect([...(construction[name] as Set<string>)].sort()).toEqual(listOf(name).sort());
  });
  it.each(['PROJECT_BUDGETS', 'PLAN_STATUSES', 'PLACE_KINDS', 'SOLAR_LOADS', 'ROOF_KINDS', 'GUARD_SITES', 'GUARD_SHIFTS', 'UNIT_ENQUIRY_KINDS'] as const)('%s', (name) => {
    expect([...(construction[name] as readonly string[])]).toEqual(listOf(name));
  });
  it('the solar estimate is the same formula', () => {
    const body = (src: string) => /export function solarEstimate[\s\S]*?\n}\n/.exec(src)![0];
    const client = fs.readFileSync(path.resolve(__dirname, '../../lib/construction.ts'), 'utf8');
    expect(body(client)).toBe(body(server));
  });
});

describe('helpers', () => {
  it('rounds tiles up to whole boxes with 10% extra', () => {
    expect(construction.boxesFor(24, 1.44)).toBe(19);
    expect(construction.boxesFor(0, 1.44)).toBe(0);
    expect(construction.boxesFor(10, 1.1)).toBe(10);
  });
  it('warns before a licence lapses', () => {
    const today = new Date('2026-12-10T09:00:00+03:00');
    expect(construction.licenceLapse('2026-12-01', today)).toBe('expired');
    expect(construction.licenceLapse('2027-01-20', today)).toBe('soon');
    expect(construction.licenceLapse('2028-01-01', today)).toBeNull();
    expect(construction.licenceLapse('next year', today)).toBeNull();
  });
  it('only emergency services of emergency trades say Call', () => {
    expect(construction.isEmergencyService('Plumbing & Electrical', '24/7 emergency plumber')).toBe(true);
    expect(construction.isEmergencyService('Plumbing & Electrical', 'Bathroom fitting')).toBe(false);
    expect(construction.isEmergencyService('Interior Design', 'Urgent redesign')).toBe(false);
  });
});

describe('home visits (F-006, F-009)', () => {
  const svc = { id: 's1', business_id: 'b1', name: 'Plumbing call-out', description: null, duration_minutes: 60, buffer_minutes: 0, price: 800, currency: 'ETB', capacity: 1, active: true };
  beforeEach(() => {
    http.get.mockResolvedValue({ data: { slots: [{ starts_at: '2026-12-14T06:30:00.000Z', ends_at: '2026-12-14T07:30:00.000Z' }] } });
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' } } });
  });
  const open = async (type: string) => {
    render(<AppointmentSheet businessId="b1" services={[svc]} businessType={type} onClose={() => {}} />);
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
  };

  it('a plumber needs the area and the job before booking', async () => {
    await open('Plumbing & Electrical');
    const book = screen.getByRole('button', { name: 'Book this time' });
    expect(book).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Area or sub-city'), { target: { value: 'Bole' } });
    fireEvent.change(screen.getByLabelText('What needs doing?'), { target: { value: 'Leaking pipe' } });
    fireEvent.click(screen.getByLabelText('It is urgent'));
    fireEvent.click(book);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ area: 'Bole', job: 'Leaking pipe', urgent: true })));
  });

  it('cleaning also asks the place and rooms; a salon asks none of it', async () => {
    await open('Cleaning Services');
    expect(screen.getByLabelText('Rooms')).toBeInTheDocument();
    cleanup();
    render(<AppointmentSheet businessId="b1" services={[svc]} businessType="Hair Salon" onClose={() => {}} />);
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('visit-fields')).toBeNull();
  });
});

describe('job quotes (F-002, F-007, F-009)', () => {
  beforeEach(() => { http.post.mockResolvedValue({ data: { access_token: 'tok' } }); });
  const contact = () => {
    fireEvent.change(screen.getByLabelText('What do you need?'), { target: { value: 'G+2 villa' } });
    fireEvent.change(screen.getByLabelText('Tell us a little more'), { target: { value: 'Three bedrooms' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
  };

  it('a builder asks the site, size and drawings, offers a site visit and bands over 10 million', async () => {
    render(<QuoteRequestForm showroomId="00000000-0000-4000-8000-000000000001" businessType="Construction Company" idPrefix="q" />);
    expect(screen.getByRole('option', { name: 'Over 10,000,000 ETB' })).toBeInTheDocument();
    contact();
    const send = screen.getByRole('button', { name: 'Send request' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Where is the site?'), { target: { value: 'Ayat' } });
    fireEvent.change(screen.getByLabelText('Size in m² (optional)'), { target: { value: '320' } });
    fireEvent.change(screen.getByLabelText('Drawings and permit (optional)'), { target: { value: 'Drawings ready' } });
    fireEvent.click(screen.getByLabelText('Ask for a site visit'));
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Preferred day'), { target: { value: addDays(todayDay(), 3) } });
    fireEvent.click(send);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/quote-request', expect.objectContaining({
      site_area: 'Ayat', size_m2: 320, plans: 'Drawings ready', site_visit_date: addDays(todayDay(), 3),
    })));
  });

  it('solar shows an estimate only; guards ask shifts', () => {
    render(<QuoteRequestForm showroomId={null} businessType="Solar Energy" idPrefix="s" />);
    fireEvent.click(screen.getByLabelText('Fridge'));
    expect(screen.getByTestId('solar-estimate')).toHaveTextContent(/Estimate only/);
    expect(screen.queryByRole('option', { name: 'Over 10,000,000 ETB' })).toBeNull();
    cleanup();
    render(<QuoteRequestForm showroomId={null} businessType="Security Services" idPrefix="g" />);
    expect(screen.getByLabelText('Shifts')).toBeInTheDocument();
  });

  // 300-type build run: the solar form's Send button stayed grey with no reason given.
  it('says what still stops Send request', () => {
    render(<QuoteRequestForm showroomId="s1" businessType="Solar Energy" idPrefix="m" />);
    expect(screen.getByTestId('form-missing')).toHaveTextContent('what the system should power');
    expect(screen.getByTestId('form-missing')).toHaveTextContent('your name');
    fireEvent.click(screen.getByLabelText('Fridge'));
    expect(screen.getByTestId('form-missing')).not.toHaveTextContent('what the system should power');
  });

  it('the owner reads the details in Orders', () => {
    render(<JobLines details={{ site_area: 'Ayat', size_m2: 320, floors: 2, plans: 'Drawings ready', site_visit_date: '2026-12-20' }} />);
    expect(screen.getByTestId('job-details')).toHaveTextContent('320 m², 2 floors');
    expect(screen.getByTestId('job-details')).toHaveTextContent('Site visit wanted: 2026-12-20');
  });
});

describe('equipment hire (F-008)', () => {
  const machine = { id: 'm1', business_id: 'b1', kind: 'equipment' as const, name: 'Excavator 20 t', description: null, photo_url: null, price_per_night: 28000, currency: 'ETB', max_guests: 1, units: 1, active: true,
    self_drive: true, driver_price_per_day: 4000, deposit_amount: 50000, licence_required: false, min_days: 3, delivery_offered: true };
  beforeEach(() => {
    http.get.mockResolvedValue({ data: { nights: [1, 2, 3, 4].map((n) => ({ night: addDays(todayDay(), n), free: 1 })) } });
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: {}, order_url: '/order/tok' } });
  });

  it('uses machine words, keeps the shortest hire and asks the site for delivery', async () => {
    render(<BookingSheet room={machine} onClose={() => {}} />);
    expect(screen.getByText('Hire this machine')).toBeInTheDocument();
    expect(screen.getByLabelText('Start')).toBeInTheDocument();
    expect(await screen.findByText('This machine is hired for at least 3 days')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('End'), { target: { value: addDays(todayDay(), 4) } });
    fireEvent.change(screen.getByPlaceholderText('Full name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByPlaceholderText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'abebe@example.test' } });
    fireEvent.click(screen.getByLabelText(/With your operator/));
    fireEvent.click(screen.getByLabelText(/Deliver it to my site/));
    const send = screen.getByRole('button', { name: 'Send booking request' });
    expect(await screen.findByTestId('booking-summary')).toHaveTextContent('96,000 ETB');
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Where is the site?'), { target: { value: 'Ayat site 3' } });
    fireEvent.click(send);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/bookings', expect.objectContaining({
      with_operator: true, deliver_to_site: true, site_location: 'Ayat site 3', guests: 1,
    })));
    // A machine carries no passengers: no "People" box (300-type run, 12 Dec).
    expect(screen.queryByLabelText('People')).toBeNull();
  });
});

describe('properties (F-005)', () => {
  const unit = { name: 'Block B, 3-bedroom', unit_type: 'Apartment', size: '142 m²', bedrooms: '3', price: '9,800,000 ETB', ready: 'June 2027 (expected)', payment_plan: '30% on contract', title_status: 'Title after handover' };
  it('shows the facts and sends a site visit as an enquiry', async () => {
    http.post.mockResolvedValue({ data: { access_token: 'tok' } });
    render(<PropertiesSection sectionIndex={0} title="Homes" units={[unit]} showroomId="site-1" themeColor="#0a5" />);
    expect(screen.getByTestId('unit-facts')).toHaveTextContent('Apartment · 142 m² · 3 bedrooms');
    expect(screen.getByText('Title after handover')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buy/ })).toBeNull();
    fireEvent.click(screen.getByTestId('unit-visit'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask for a site visit' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/unit-enquiry', expect.objectContaining({ unit: 'Block B, 3-bedroom', kind: 'visit' })));
    expect(await screen.findByTestId('unit-enquiry-sent')).toBeInTheDocument();
  });
});

describe('builder fields on the site (F-003, F-004, F-006, F-010)', () => {
  const biz = { business_name: 'Abay Builders', business_type: 'Plumbing & Electrical', business_contact_phone: '+251911000111' };
  const show = (section: Record<string, unknown>) => render(<SectionRenderer section={section as never} sectionIndex={0} profile={biz} onBuy={() => {}} />);

  it('tiles show how many boxes', () => {
    render(<TileBoxes m2PerBox={1.44} name="Porcelain 60x60" />);
    fireEvent.change(screen.getByLabelText('Your floor area in m²'), { target: { value: '24' } });
    expect(screen.getByTestId('tile-boxes')).toHaveTextContent('19 boxes');
  });
  it('a licence shows its grade and never shows a lapsed date as valid', () => {
    show({ type: 'certifications', certs: [
      { name: 'Contractor licence', grade: 'General Contractor, grade 3', validUntil: '2099-07-07' },
      { name: 'Old permit', validUntil: '2020-01-01' }] });
    expect(screen.getByText('General Contractor, grade 3')).toBeInTheDocument();
    const dates = screen.getAllByTestId('cert-valid-until').map((n) => n.textContent);
    expect(dates).toEqual(['Valid until 2099-07-07', 'Expired 2020-01-01']);
  });
  it('projects show their facts; contact shows the areas served', () => {
    show({ type: 'portfolio', portfolio: [{ title: 'Villa', kind: 'Residential G+2', location: 'Ayat', size: '320 m²', year: '2025' }] });
    expect(screen.getByTestId('project-facts')).toHaveTextContent('Residential G+2 · Ayat · 320 m² · 2025');
    cleanup();
    show({ type: 'contact', areas: 'Bole, CMC and Ayat' });
    expect(screen.getByTestId('areas-served')).toHaveTextContent('Bole, CMC and Ayat');
  });
  it('an emergency service says Call; a normal one does not', () => {
    show({ type: 'services', services: [{ name: '24/7 emergency plumber', price: 'From 800 ETB' }, { name: 'Bathroom fitting', price: 'From 8,000 ETB' }] });
    expect(screen.getAllByTestId('service-call')).toHaveLength(1);
  });
});
