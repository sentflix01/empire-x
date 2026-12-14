/**
 * Visitor forms fill in a signed-in visitor's name and email (300-type run, 14 Dec):
 * ten forms asked them to type both again. A guest still starts with empty boxes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const auth = vi.hoisted(() => ({ user: null as null | { id: string; full_name?: string; email?: string } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: {} })), post: vi.fn() }, apiFetch: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_k: string, d?: string) => d ?? _k }) }));

import QuoteRequestForm from '@/components/professional/QuoteRequestForm';
import JobApplyForm from '@/components/professional/JobApplyForm';
import { VehicleEnquiryForm } from '@/components/transport/VehicleEnquiry';

const forms = () => [
  <QuoteRequestForm key="q" showroomId="s1" businessType="Law Firm" idPrefix="qr" />,
  <JobApplyForm key="j" showroomId="s1" jobTitle="Receptionist" />,
  <VehicleEnquiryForm key="v" showroomId="s1" vehicle="Toyota Corolla 2018" kind="question" />,
];

describe('contact details for a signed-in visitor', () => {
  beforeEach(() => { auth.user = null; });

  it('are filled in, and the quote form says the request also shows in Orders', () => {
    auth.user = { id: 'u1', full_name: 'Hana Tesfaye ', email: 'hana@example.test' };
    for (const f of forms()) {
      const { unmount, container } = render(f);
      expect((container.querySelector('input[type=email]') as HTMLInputElement).value).toBe('hana@example.test');
      expect(screen.getAllByDisplayValue('Hana Tesfaye').length).toBeGreaterThan(0);
      unmount();
    }
    render(<QuoteRequestForm showroomId="s1" businessType="Law Firm" idPrefix="qr" />);
    expect(screen.getByText('We email you a private link to your request. It also shows in your Orders.')).toBeInTheDocument();
  });

  it('start empty for a guest', () => {
    for (const f of forms()) {
      const { unmount, container } = render(f);
      expect((container.querySelector('input[type=email]') as HTMLInputElement).value).toBe('');
      unmount();
    }
    render(<QuoteRequestForm showroomId="s1" businessType="Law Firm" idPrefix="qr" />);
    expect(screen.getByText('No account needed. We email you a private link to your request.')).toBeInTheDocument();
  });

  it('are filled in when the account arrives after the form opened, keeping what was typed', () => {
    for (const f of forms()) {
      auth.user = null;
      const { container, rerender, unmount } = render(f);
      const email = container.querySelector('input[type=email]') as HTMLInputElement;
      expect(email.value).toBe('');
      fireEvent.change(email, { target: { value: 'typed@example.test' } });
      auth.user = { id: 'u1', full_name: 'Hana Tesfaye', email: 'hana@example.test' };
      rerender(React.cloneElement(f));
      expect(email.value).toBe('typed@example.test');
      expect(screen.getAllByDisplayValue('Hana Tesfaye').length).toBeGreaterThan(0);
      unmount();
    }
  });
});
