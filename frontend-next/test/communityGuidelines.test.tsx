/**
 * Community Guidelines are published to users (audit NB-117), say how rules
 * are enforced and how to contest a decision without promising an appeal
 * feature that does not exist, and are linked from the report dialog.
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

  it('explains how to contest a decision by email, without an in-app appeal promise', () => {
    const { container } = render(<CommunityGuidelinesPage />);
    const text = container.textContent ?? '';
    expect(text).toContain(`within ${APPEAL_WINDOW_DAYS} days`);
    expect(text).toContain('There is no appeal form in the app yet');
    expect(text).not.toMatch(/in-app appeal process|appeals portal|nodbusiness\.app/);
    const hrefs = [...container.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(`mailto:${CONTACT_EMAIL}?subject=Appeal`);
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
