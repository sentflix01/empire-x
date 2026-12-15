/**
 * Community Guidelines are published to users (audit NB-117), say how rules
 * are enforced and how to appeal a decision (in the app, or signed out on
 * /appeal; NB-012), and are linked from the report dialog.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }) }));
vi.mock('@/lib/socialApi', () => ({ REPORT_REASONS: [{ value: 'spam', label: 'Spam' }], report: vi.fn() }));

import CommunityGuidelinesPage from '@/views/CommunityGuidelines';
import ReportDialog from '@/components/feed/ReportDialog';
import { APPEAL_WINDOW_DAYS, CONTACT_EMAIL } from '@/lib/legalIdentity';
import { isPublicPath } from '@/lib/publicPaths';

describe('Community Guidelines page', () => {
  it('has a title, a visible date and the rule sections', () => {
    render(<CommunityGuidelinesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Community Guidelines' })).toBeTruthy();
    expect(screen.getByText(/Last updated 9 December 2026/)).toBeTruthy();
    for (const name of [/Keep people safe/, /Respect people/, /Be honest/, /Buy and sell fairly/, /How we enforce these rules/]) {
      expect(screen.getByRole('heading', { level: 3, name })).toBeTruthy();
    }
  });

  it('explains the in-app and signed-out appeal routes, the 180-day window and the email fallback (NB-012)', () => {
    const { container } = render(<CommunityGuidelinesPage />);
    const text = container.textContent ?? '';
    expect(APPEAL_WINDOW_DAYS).toBe(180);
    expect(text).toContain(`within ${APPEAL_WINDOW_DAYS} days`);
    expect(text).not.toContain('There is no appeal form in the app yet');
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/account/standing');
    expect(hrefs).toContain('/appeal');
    expect(hrefs).toContain(`mailto:${CONTACT_EMAIL}?subject=Appeal`);
  });

  it('the signed-out appeal page is public', () => {
    expect(isPublicPath('/appeal')).toBe(true);
  });

  it('says payments go to the seller and Nodbusiness never holds money', () => {
    const { container } = render(<CommunityGuidelinesPage />);
    expect(container.textContent).toContain('Nodbusiness never holds your money');
  });

  it('is readable without signing in', () => {
    expect(isPublicPath('/community-guidelines')).toBe(true);
  });
});

describe('Report dialog', () => {
  it('links to the Community Guidelines in a new tab', () => {
    render(<ReportDialog open onOpenChange={() => {}} targetType="post" targetId="00000000-0000-0000-0000-000000000000" />);
    const link = screen.getByRole('link', { name: 'Read the Community Guidelines' });
    expect(link.getAttribute('href')).toBe('/community-guidelines');
    expect(link.getAttribute('target')).toBe('_blank');
  });
});
