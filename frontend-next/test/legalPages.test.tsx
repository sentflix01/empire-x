/**
 * Legal pages name a real operator and an inbox that receives mail (audit
 * LEGAL-02 / LEGAL-03), and the privacy policy names every service that
 * receives personal data (PRIV-02).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('tab=privacy'), useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import ServiceAgreement from '@/views/ServiceAgreement';
import { CONTACT_EMAIL } from '@/lib/legalIdentity';

function openAll() {
  // Accordion sections are collapsed: open every one so their text is in the DOM.
  // Section headers are numbered ("3. Data Sharing"); tab buttons are not, and clicking them would switch tabs.
  for (const button of screen.queryAllByRole('button', { name: /^\s*\d+\./ })) fireEvent.click(button);
}

describe('Service Agreement page', () => {
  it('shows the operator and a working contact, never the placeholders', () => {
    const { container } = render(<ServiceAgreement />);
    openAll();
    const text = container.textContent ?? '';
    expect(text).toContain('Addis Ababa, Ethiopia');
    expect(text).toContain(CONTACT_EMAIL);
    expect(text).not.toMatch(/City, Country|@nodbusiness\.app|\[TBD\]/);
    for (const link of container.querySelectorAll('a[href^="mailto:"]')) {
      expect(link.getAttribute('href')).toContain(CONTACT_EMAIL);
    }
  });

  it('names every service that receives personal data in the privacy policy', () => {
    const { container } = render(<ServiceAgreement />);
    openAll();
    const text = container.textContent ?? '';
    for (const name of ['Supabase', 'Render', 'Vercel', 'Upstash', 'Cloudflare', 'Chapa', 'Stripe', 'Resend', 'Gmail', 'OpenAI',
      'Google Gemini', 'Anthropic', 'Telegram', 'YouTube', 'OpenStreetMap', 'Open Food Facts', 'Sentry']) {
      expect(text).toContain(name);
    }
    expect(text).toMatch(/Legal Basis/);
    expect(text).toMatch(/International Transfers/);
    // NB-024: the categories the code collects are disclosed.
    for (const category of ['ID document', 'selfie', 'receipt', 'delivery address', 'live location', 'Telegram chat ID']) {
      expect(text).toContain(category);
    }
    // NB-030: the Ethiopian law is cited by its number; NB-031: no API proxy claim.
    expect(text).toContain('Proclamation No. 1321/2024');
    expect(text).not.toMatch(/network in front of the API/);
  });

  it('publishes one retention schedule that matches the code (NB-025)', () => {
    const { container } = render(<ServiceAgreement />);
    openAll();
    const text = container.textContent ?? '';
    expect(text).toContain('Backups: 14 days');
    expect(text).not.toMatch(/7-day retention|Server logs: 90 days/);
    expect(text).toMatch(/Earlier versions of your published website.*The last 10 for each website/);
  });

  it('lists only the cookies the app sets (NB-123)', () => {
    const { container } = render(<ServiceAgreement />);
    fireEvent.click(screen.getByRole('button', { name: 'Cookie Policy' }));
    openAll();
    const text = container.textContent ?? '';
    for (const name of ['refresh_token', 'nb_auth', 'demo_session']) expect(text).toContain(name);
    expect(text).not.toMatch(/access_token|_vercel_jwt/);
  });

  it('has a refund tab and a seller agreement that never holds payouts (NB-127, NB-027)', () => {
    const { container } = render(<ServiceAgreement />);
    fireEvent.click(screen.getByRole('button', { name: 'Refund Policy' }));
    openAll();
    expect(container.textContent).toContain('Within 14 days');
    fireEvent.click(screen.getByRole('button', { name: 'Seller Agreement' }));
    openAll();
    const text = container.textContent ?? '';
    expect(text).toContain('never holds customer funds');
    expect(text).not.toMatch(/payouts will be held|decision is final/i);
  });

  it('shows the Community Guidelines tab with how to appeal (NB-117)', () => {
    render(<ServiceAgreement />);
    fireEvent.click(screen.getByRole('button', { name: 'Community Guidelines' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Community Guidelines' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /If you think we got it wrong/ })).toBeTruthy();
    expect(screen.getByText(/Last updated 9 December 2026/)).toBeTruthy();
  });

  it('publishes an accessibility statement with the target, known limits and a contact (F-055)', () => {
    const { container } = render(<ServiceAgreement />);
    fireEvent.click(screen.getByRole('button', { name: 'Accessibility' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Accessibility' })).toBeTruthy();
    openAll();
    const text = container.textContent ?? '';
    expect(text).toContain('WCAG) 2.2, level AA');
    expect(text).toContain('partially conformant');
    expect(text).toContain('Known limitations');
    const links = screen.getAllByRole('link', { name: CONTACT_EMAIL }).map((l) => l.getAttribute('href'));
    expect(links.some((href) => href?.includes('Accessibility%20problem'))).toBe(true);
  });

  it('tells screen readers whether a section is open', () => {
    render(<ServiceAgreement />);
    const [first] = screen.getAllByRole('button', { name: /^\s*1\./ });
    expect(first.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('people named in orders (audit batch 28)', () => {
  it('the privacy policy says a child\'s details can be in an order, who gives them and when they go', () => {
    const { container } = render(<ServiceAgreement />);
    openAll();
    const text = container.textContent ?? '';
    expect(text).toMatch(/parent or guardian gives the child’s first name and age or date of birth/);
    expect(text).toMatch(/details of any child or other person you ordered for, are removed from your orders at once/);
    expect(text).toMatch(/Newsletter sign-ups on a business website/);
  });
});
