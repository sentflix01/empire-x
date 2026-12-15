/**
 * Education on the website (audit note/2026-12-09-education-audit, F-002 to
 * F-005; owner decisions 9 Dec 2026), builder A: classes with places left and
 * a waiting list, enrolling from a schedule row, "Apply for a place" for a
 * child, "for me / for my child" and weekly lessons on bookings, and the
 * owner's answers in Orders.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import ClassesSection from '@/components/education/ClassesSection';
import ScheduleRowButton from '@/components/education/ScheduleRowButton';
import SchoolApplicationSection from '@/components/education/SchoolApplicationSection';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import RequestPricing from '@/components/orders/RequestPricing';
import { isTeachingType } from '@/lib/education';
import { riskyPhrases, topicsFor } from '@/lib/contentRules';
import { guideBySlug } from '@/lib/sellerGuide';
import { addDays, todayDay } from '@/lib/roomDates';

const start = addDays(todayDay(), 20);
// As visitors get them (review 2026-12-09): no class size, business id or active flag.
const base = { description: null, starts_on: start, schedule_text: 'Mon and Wed, 5:30 pm', weeks: 8, currency: 'ETB' };
const open = { ...base, id: 'c1', name: 'English for beginners', price: 3500, is_free: false, for_children: false, seats_left: 4 };
const full = { ...base, id: 'c2', name: 'IELTS preparation', price: 6000, is_free: false, for_children: false, seats_left: 0 };
const kids = { ...base, id: 'c3', name: 'Saturday art for kids', price: null, is_free: true, for_children: true, seats_left: 6 };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockImplementation(async (url: string) => (url.endsWith('/classes') ? { data: { classes: [open, full, kids] } } : { data: {} }));
  http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' }, waitlisted: false } });
});

const fillContact = (dlg: HTMLElement) => {
  fireEvent.change(within(dlg).getByPlaceholderText('Full name'), { target: { value: 'Hanna Tesfaye' } });
  fireEvent.change(within(dlg).getByPlaceholderText('Phone'), { target: { value: '+251911555666' } });
  fireEvent.change(within(dlg).getByPlaceholderText('Email'), { target: { value: 'hanna@example.test' } });
};

describe('classes with places left and a waiting list (F-002, F-003)', () => {
  it('shows the start date, price and places left; enrols in an open class with its id', async () => {
    render(<ClassesSection sectionIndex={1} title="Classes" businessId="b1" themeColor="#1d4ed8" />);
    const cards = await screen.findAllByTestId('class-card');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('3,500 ETB');
    expect(cards[0]).toHaveTextContent('4 places left');
    expect(cards[0]).toHaveTextContent('Mon and Wed, 5:30 pm');
    fireEvent.click(within(cards[0]).getByRole('button', { name: 'Enrol' }));
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).getByTestId('enrol-summary')).toHaveTextContent('English for beginners');
    expect(within(dlg).queryByText(/delivery/i)).toBeNull();
    fillContact(dlg);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Send enrolment' }));
    expect(await within(dlg).findByText('Enrolment sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/enrolments', expect.objectContaining({ class_id: 'c1', buyer_name: 'Hanna Tesfaye' }));
  });

  it('a full class offers the waiting list', async () => {
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o2' }, waitlisted: true } });
    render(<ClassesSection sectionIndex={1} title="Classes" businessId="b1" themeColor="#1d4ed8" />);
    const cards = await screen.findAllByTestId('class-card');
    expect(within(cards[1]).getByTestId('class-seats')).toHaveTextContent('Full');
    fireEvent.click(within(cards[1]).getByRole('button', { name: 'Full · join the waiting list' }));
    const dlg = screen.getByRole('dialog');
    fillContact(dlg);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Join the waiting list' }));
    expect(await within(dlg).findByText('On the waiting list')).toBeInTheDocument();
    expect(within(dlg).getByRole('status')).toHaveTextContent('No place is held yet');
  });

  it("a children's class is enrolled by a parent with the child's first name and consent", async () => {
    render(<ClassesSection sectionIndex={1} title="Classes" businessId="b1" themeColor="#1d4ed8" />);
    const cards = await screen.findAllByTestId('class-card');
    fireEvent.click(within(cards[2]).getByRole('button', { name: 'Sign up' }));
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).queryByLabelText('For me')).toBeNull();
    fillContact(dlg);
    const send = within(dlg).getByRole('button', { name: 'Sign up' });
    expect(send).toBeDisabled();
    expect(within(dlg).getByTestId('form-missing')).toHaveTextContent("To send, add the child's first name, a tick in the consent box.");
    fireEvent.change(within(dlg).getByLabelText("Child's first name"), { target: { value: 'Liya' } });
    fireEvent.change(within(dlg).getByLabelText('Age (optional)'), { target: { value: '7' } });
    expect(send).toBeDisabled();
    expect(within(dlg).getByTestId('form-missing')).toHaveTextContent('To send, add a tick in the consent box.');
    fireEvent.click(within(dlg).getByRole('checkbox'));
    expect(send).toBeEnabled();
    expect(within(dlg).getByTestId('form-missing')).toBeEmptyDOMElement();
    expect(within(dlg).getByText(/do not add medical or allergy details/)).toBeInTheDocument();
    fireEvent.click(send);
    await within(dlg).findByText('Signed up');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/enrolments', expect.objectContaining({ class_id: 'c3', for_child: true, learner_name: 'Liya', learner_age: '7', guardian_consent: true }));
  });

  it('in the Studio preview links to the Classes page and does not enrol', async () => {
    render(<ClassesSection sectionIndex={1} title="Classes" businessId="b1" themeColor="#1d4ed8" preview />);
    expect(await screen.findByRole('link', { name: 'Manage classes' })).toHaveAttribute('href', '/business/classes?business=b1');
    expect(screen.getByRole('button', { name: 'Enrol' })).toBeDisabled();
  });
});

describe('schedule rows (F-002)', () => {
  it('on an Education site a row opens the enrol form with the course and date, not an order with a delivery address', async () => {
    const onBuy = vi.fn();
    render(<ScheduleRowButton row={{ title: 'Placement test', date: 'Sat 10 Jan, 9am', price: '1,200 ETB' }} category="Education" showroomId="s1" themeColor="#1d4ed8" onBuy={onBuy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enrol' }));
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).getByTestId('enrol-summary')).toHaveTextContent('Sat 10 Jan, 9am');
    expect(within(dlg).getByTestId('enrol-summary')).toHaveTextContent('1,200 ETB');
    fillContact(dlg);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Send enrolment' }));
    await within(dlg).findByText('Enrolment sent');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/enrolments', expect.objectContaining({ showroom_id: 's1', item_title: 'Placement test', item_date: 'Sat 10 Jan, 9am' }));
    expect(onBuy).not.toHaveBeenCalled();
  });

  it('a free row is a sign-up; a row with no price is an enrolment the school prices', () => {
    const { rerender } = render(<ScheduleRowButton row={{ title: 'Open day for parents', price: 'Free' }} category="Education" showroomId="s1" themeColor="#1d4ed8" />);
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
    rerender(<ScheduleRowButton row={{ title: 'Conversation club', price: '' }} category="Education" showroomId="s1" themeColor="#1d4ed8" />);
    expect(screen.getByRole('button', { name: 'Enrol' })).toBeInTheDocument();
  });

  it('other categories, and rows that sell a ticket product, keep the older Book button', () => {
    const onBuy = vi.fn();
    const { rerender } = render(<ScheduleRowButton row={{ title: 'Wine tasting', price: '900 ETB' }} category="Food & Beverage" showroomId="s1" themeColor="#000" onBuy={onBuy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Book' }));
    expect(onBuy).toHaveBeenCalledWith(expect.objectContaining({ title: 'Wine tasting' }));
    rerender(<ScheduleRowButton row={{ title: 'Exam ticket', product_id: 'p1' }} category="Education" showroomId="s1" themeColor="#000" onBuy={onBuy} />);
    expect(screen.getByRole('button', { name: 'Book' })).toBeInTheDocument();
  });
});

describe('Apply for a place (F-004)', () => {
  it("asks for the program, start, child's first name and date of birth, and the parent's consent", async () => {
    render(<SchoolApplicationSection showroomId="s1" programs={['Nursery', 'KG 1']} terms={['September 2027']} themeColor="#be185d" sectionIndex={3} />);
    const form = screen.getByTestId('school-application-form');
    const send = within(form).getByRole('button', { name: 'Send application' });
    fireEvent.change(within(form).getByLabelText('Program'), { target: { value: 'KG 1' } });
    fireEvent.change(within(form).getByLabelText("Child's first name"), { target: { value: 'Liya' } });
    fireEvent.change(within(form).getByLabelText("Child's date of birth"), { target: { value: addDays(todayDay(), -4 * 365) } });
    fireEvent.change(within(form).getByLabelText('Your name (parent or guardian)'), { target: { value: 'Hanna Tesfaye' } });
    fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(within(form).getByLabelText('Email'), { target: { value: 'hanna@example.test' } });
    expect(within(form).getByLabelText('Start')).toHaveValue('September 2027');
    expect(send).toBeDisabled();
    // The 300-type build run: say why the button is grey (here, only the consent box is left).
    expect(within(form).getByTestId('form-missing')).toHaveTextContent(/^To send, add .*consent[^,]*\.$/);
    fireEvent.click(within(form).getByRole('checkbox'));
    expect(send).toBeEnabled();
    expect(within(form).getByTestId('form-missing')).toBeEmptyDOMElement();
    fireEvent.click(send);
    expect(await screen.findByText('Application sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/school-application', expect.objectContaining({
      showroom_id: 's1', program: 'KG 1', start_term: 'September 2027', child_first_name: 'Liya', guardian_consent: true,
    }));
  });

  it('says when the date of birth is there but not possible', () => {
    render(<SchoolApplicationSection showroomId="s1" programs={['KG 1']} terms={['September 2027']} themeColor="#be185d" sectionIndex={3} />);
    const form = screen.getByTestId('school-application-form');
    fireEvent.change(within(form).getByLabelText("Child's date of birth"), { target: { value: addDays(todayDay(), 30) } });
    expect(within(form).getByTestId('form-missing')).toHaveTextContent('a date of birth before today, for a child under 19');
  });

  it('never sends from the Studio preview', () => {
    render(<SchoolApplicationSection showroomId="s1" programs={[]} terms={[]} themeColor="#be185d" sectionIndex={3} preview />);
    expect(screen.getByRole('button', { name: 'Send application (works once published)' })).toBeDisabled();
    expect(screen.getByTestId('form-missing')).toBeEmptyDOMElement();
  });
});

describe('lesson bookings: for my child, and weekly (F-005)', () => {
  const lesson = { id: 's1', business_id: 'b1', name: 'Driving lesson', description: null, duration_minutes: 45, buffer_minutes: 0, price: 800, currency: 'ETB', capacity: 1, active: true, weekly_max_weeks: 8 };
  beforeEach(() => {
    http.get.mockImplementation(async () => ({ data: { slots: [{ starts_at: '2026-12-14T06:30:00.000Z', ends_at: '2026-12-14T07:15:00.000Z' }] } }));
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' }, series: [1, 2, 3, 4].map((i) => ({ access_token: `t${i}`, order: {} })) } });
  });

  it('a teaching business asks who the lesson is for and offers the same time every week', async () => {
    render(<AppointmentSheet businessId="b1" services={[lesson]} businessType="Music School" onClose={() => {}} />);
    fireEvent.change(screen.getByTestId('weekly-choice'), { target: { value: '4' } });
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('learner-fields')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('For my child'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hanna Tesfaye' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hanna@example.test' } });
    expect(screen.getByRole('button', { name: 'Book this time' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Child's first name"), { target: { value: 'Liya' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByTestId('weekly-booked')).toHaveTextContent('4 weeks');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ weeks: 4, for_child: true, learner_name: 'Liya', guardian_consent: true }));
  });

  it('other businesses are not asked who the booking is for', async () => {
    render(<AppointmentSheet businessId="b1" services={[{ ...lesson, weekly_max_weeks: null }]} businessType="Dental Clinic" onClose={() => {}} />);
    expect(screen.queryByTestId('weekly-choice')).toBeNull();
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('learner-fields')).toBeNull();
  });

  it('teaching types exclude the Education shops', () => {
    expect(isTeachingType('Driving School')).toBe(true);
    expect(isTeachingType('Kindergarten')).toBe(true);
    expect(isTeachingType('School Supply')).toBe(false);
    expect(isTeachingType('Dental Clinic')).toBe(false);
  });
});

describe('the school answers in Orders', () => {
  it('a waiting-list enrolment is offered the place', async () => {
    const onUpdated = vi.fn();
    http.post.mockResolvedValue({ data: { order: { id: 'o1', waitlisted: false } } });
    render(<RequestPricing order={{ id: 'o1', quantity: 1, product_type: 'enrolment', waitlisted: true, unit_price: 6000 }} onUpdated={onUpdated} />);
    expect(screen.getByTestId('waitlist-actions')).toHaveTextContent('no place is held');
    fireEvent.click(screen.getByRole('button', { name: 'Offer the place' }));
    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/o1/offer-place', {});
  });

  it('an enrolment is confirmed at the class price, prefilled', () => {
    render(<RequestPricing order={{ id: 'o1', quantity: 1, product_type: 'enrolment', unit_price: 3500, listed_price_text: '3,500 ETB' }} onUpdated={() => {}} />);
    expect(screen.getByText(/Confirm this enrolment at the class price/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Price per place/)).toBeInTheDocument();
    expect(screen.getByRole('spinbutton')).toHaveValue(3500);
  });

  it('a school application has no price: the school offers a place or says none is available', () => {
    render(<RequestPricing order={{ id: 'o1', quantity: 1, product_type: 'admission' }} onUpdated={() => {}} />);
    expect(screen.getByTestId('admission-actions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No place available' })).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).toBeNull();
  });
});

describe('Education publish rules (F-006, F-008)', () => {
  it.each([
    'Get your licence in one week, no test needed', 'Pass guaranteed', 'Our certificate is recognised everywhere', 'A government-accredited diploma', 'guaranteed band 7',
  ])('warns about "%s"', (text) => {
    expect(riskyPhrases(text).map((h) => h.topic)).toContain('education');
  });

  it.each(['Certificate in 6 weeks', 'Theory classes and driving lessons', 'Add your accreditation'])('does not warn about "%s"', (text) => {
    expect(riskyPhrases(text).filter((h) => h.topic === 'education')).toEqual([]);
  });

  it('teaching sites, classes and applications get the Education topic; the shops do not', () => {
    expect(topicsFor({ main_category: 'Education', type: 'Kindergarten' }, [])).toContain('education');
    expect(topicsFor({ main_category: 'Education', type: 'School Supply' }, [])).not.toContain('education');
    expect(topicsFor({ main_category: 'Beauty & Personal Care', type: 'Hair Salon' }, [{ type: 'classes' }])).toEqual(expect.arrayContaining(['education', 'payments']));
  });

  it('has a guide page for schools', () => {
    expect(guideBySlug('education')?.title).toBe('Schools, courses and children');
  });
});
