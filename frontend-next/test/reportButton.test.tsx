/**
 * Report buttons on products, business reviews, business profiles and
 * websites (NB-059): signed-in non-owners only; product, review and website
 * reports use their own API targets (a website is "showroom", DECISIONS
 * 2026-12-18); a business reports the owner's account with the business named
 * (the API has no business target yet).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const auth = vi.hoisted(() => ({ user: { id: 'viewer' } as { id: string } | null }));
const report = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/socialApi', () => ({ REPORT_REASONS: [{ value: 'scam', label: 'Scam or fraud' }], report }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ReportButton from '@/components/feed/ReportButton';

beforeEach(() => { report.mockClear(); auth.user = { id: 'viewer' }; });

async function sendReport() {
  fireEvent.click(screen.getByRole('radio', { name: 'Scam or fraud' }));
  fireEvent.click(screen.getByRole('button', { name: 'report.send' }));
  await waitFor(() => expect(report).toHaveBeenCalled());
}

describe('ReportButton', () => {
  it('reports a product with the product target', async () => {
    render(<ReportButton targetType="product" targetId="prod-1" ownerId="seller" iconOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Report this product' }));
    expect(screen.getByText('Report product')).toBeTruthy();
    await sendReport();
    expect(report).toHaveBeenCalledWith('product', 'prod-1', 'scam', '');
  });

  it('reports a business review with the business_review target', async () => {
    render(<ReportButton targetType="business_review" targetId="rev-1" ownerId="reviewer" />);
    fireEvent.click(screen.getByRole('button', { name: /Report this review/ }));
    await sendReport();
    expect(report).toHaveBeenCalledWith('business_review', 'rev-1', 'scam', '');
  });

  it('reports a person from their profile, and offers nothing on your own (NB-116)', async () => {
    const { unmount } = render(<ReportButton targetType="user" targetId="viewer" ownerId="viewer" iconOnly />);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    render(<ReportButton targetType="user" targetId="person" ownerId="person" iconOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Report this person' }));
    expect(screen.getByText('Report person')).toBeTruthy();
    await sendReport();
    expect(report).toHaveBeenCalledWith('user', 'person', 'scam', '');
  });

  it('reports a business through its owner, naming the business', async () => {
    render(<ReportButton targetType="user" targetId="owner" ownerId="owner" subject="business" context="Reported business: Shop (business b-1)" iconOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Report this business' }));
    expect(screen.getByText('Report business')).toBeTruthy();
    await sendReport();
    expect(report).toHaveBeenCalledWith('user', 'owner', 'scam', 'Reported business: Shop (business b-1)');
  });

  it('reports a website with the showroom target, not its owner', async () => {
    render(<ReportButton targetType="showroom" targetId="site-1" ownerId="owner" subject="site" iconOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Report this website' }));
    expect(screen.getByText('Report website')).toBeTruthy();
    await sendReport();
    expect(report).toHaveBeenCalledWith('showroom', 'site-1', 'scam', '');
  });

  it('is hidden from guests and from the owner', () => {
    auth.user = null;
    const { rerender } = render(<ReportButton targetType="product" targetId="p" ownerId="seller" />);
    expect(screen.queryByTestId('report-button')).toBeNull();
    auth.user = { id: 'seller' };
    rerender(<ReportButton targetType="product" targetId="p" ownerId="seller" />);
    expect(screen.queryByTestId('report-button')).toBeNull();
  });
});
