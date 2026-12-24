/**
 * The public site's "Get a quote" form is a real modal dialog with labelled
 * fields (WCAG 1.3.1, 1.3.5, 2.4.3, 4.1.2; WAI-ARIA APG Dialog; audit NB-298).
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'cafe' }),
  usePathname: () => '/showroom/cafe',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockResolvedValue({ data: {} }) } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import { GetQuoteModal } from '@/views/ShowroomView';

function renderModal(isAuthenticated: boolean, onClose = vi.fn()) {
  render(
    <>
      <button type="button">Get a quote</button>
      <GetQuoteModal serviceName="Catering" businessName="Abebe Cafe" ownerId="o1" isAuthenticated={isAuthenticated} onClose={onClose} />
    </>,
  );
  return onClose;
}

describe('GetQuoteModal', () => {
  it('is a labelled modal dialog that takes focus and closes on Escape', () => {
    const onClose = renderModal(true);
    const dialog = screen.getByRole('dialog', { name: 'Send a request' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Catering · Abebe Cafe');
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('names every field and gives the browser autofill hints', () => {
    renderModal(true);
    const name = screen.getByRole('textbox', { name: /Your Name/ });
    expect(name).toHaveAttribute('autocomplete', 'name');
    expect(name).toBeRequired();
    const phone = screen.getByRole('textbox', { name: /Phone/ });
    expect(phone).toHaveAttribute('type', 'tel');
    expect(phone).toHaveAttribute('autocomplete', 'tel');
    expect(phone).toBeRequired();
    expect(phone).not.toHaveAttribute('placeholder', expect.stringContaining('+1'));
    expect(screen.getByRole('textbox', { name: 'Email (optional)' })).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument();
  });

  it('sends a guest to sign in and back to this site', () => {
    renderModal(false);
    expect(screen.getByRole('link', { name: 'Sign in to continue' })).toHaveAttribute('href', '/login?return=%2Fshowroom%2Fcafe');
  });
});
