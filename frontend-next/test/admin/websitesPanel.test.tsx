/**
 * Admin → Websites and website reports (DECISIONS 2026-12-18): a reported
 * website offers "Take down website"; the Websites tab lists sites, needs a
 * reason for a takedown or restore, asks before taking a site down, and calls
 * the admin takedown and restore routes.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, post, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));
const { confirmAction } = vi.hoisted(() => ({ confirmAction: vi.fn() }));
vi.mock('@/lib/confirmAction', () => ({ confirmAction, promptText: vi.fn(), showNotice: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import ReportsQueue from '@/components/admin/ReportsQueue';
import WebsitesPanel from '@/components/admin/WebsitesPanel';
import type { AdminSite, ModerationReport } from '@/lib/api/moderation';

const siteReport: ModerationReport = {
  id: 'rep-s', target_type: 'showroom', target_id: 'site-1', reason: 'scam', details: null, status: 'pending',
  is_automated: false, reporter_email: 'r@example.test', created_at: new Date().toISOString(), severity: 8,
  target_owner_id: 'owner-1', target_owner_email: 'o@example.test', target_owner_name: 'Owner', target_owner_banned: false,
  target_preview: 'Fake Shop - cheap phones', target_removed: false, target_missing: false, target_link: '/showroom/fake-shop',
};
const live: AdminSite = {
  id: 'site-1', title: 'Fake Shop', slug: 'fake-shop', category: 'Retail', status: 'published', created_at: new Date().toISOString(),
  view_count: 12, removed_at: null, removal_reason: null, status_before_removal: null, owner_id: 'owner-1',
  owner_email: 'o@example.test', owner_name: 'Owner', open_reports: 2,
};
const down: AdminSite = { ...live, id: 'site-2', title: 'Old Shop', status: 'archived', removed_at: new Date().toISOString(), removal_reason: 'Impersonation', open_reports: 0 };

beforeEach(() => { vi.clearAllMocks(); confirmAction.mockResolvedValue(true); });

describe('a reported website in the queue', () => {
  it('is labelled Website, links to its address and offers a takedown after confirming', async () => {
    const onResolved = vi.fn();
    post.mockResolvedValueOnce({ data: {} });
    render(<ReportsQueue reports={[siteReport]} onResolved={onResolved} />);
    expect(screen.getByText('Website')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open the reported website/ })).toHaveAttribute('href', '/showroom/fake-shop');
    fireEvent.change(screen.getByLabelText('Reason for the decision'), { target: { value: 'Scam shop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Take down website' }));
    await waitFor(() => expect(onResolved).toHaveBeenCalled());
    expect(confirmAction).toHaveBeenCalledWith(expect.objectContaining({ destructive: true, confirmLabel: 'Take down' }));
    expect(post).toHaveBeenCalledWith('/api/moderation/reports/rep-s/action', { action: 'remove_content', reason: 'Scam shop' });
    expect(toastSuccess).toHaveBeenCalledWith('Website taken down');
  });
});

describe('WebsitesPanel', () => {
  it('lists websites with their status and open reports', async () => {
    get.mockResolvedValue({ data: { showrooms: [live, down] } });
    render(<WebsitesPanel />);
    expect(await screen.findByText('Fake Shop')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/admin/showrooms', { params: { q: '', filter: 'all', limit: '50' } });
    expect(screen.getByText('2 open reports')).toBeInTheDocument();
    expect(screen.getByText('taken down')).toBeInTheDocument();
    expect(screen.getByText('Reason: Impersonation')).toBeInTheDocument();
  });

  it('needs a reason, then takes a site down and reloads', async () => {
    get.mockResolvedValue({ data: { showrooms: [live] } });
    post.mockResolvedValueOnce({ data: { taken_down: true } });
    render(<WebsitesPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Take down' }));
    fireEvent.click(screen.getByRole('button', { name: 'Take down website' }));
    expect(toastError).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Why are you taking it down/), { target: { value: 'Sells fake phones' } });
    fireEvent.click(screen.getByRole('button', { name: 'Take down website' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/admin/showrooms/site-1/takedown', { reason: 'Sells fake phones' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('restores a taken-down site', async () => {
    get.mockResolvedValue({ data: { showrooms: [down] } });
    post.mockResolvedValueOnce({ data: { status: 'published' } });
    render(<WebsitesPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
    fireEvent.change(screen.getByLabelText(/Why are you restoring it/), { target: { value: 'Owner proved it is theirs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Restore website' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/admin/showrooms/site-2/restore', { reason: 'Owner proved it is theirs' }));
    expect(confirmAction).not.toHaveBeenCalled();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Website restored and live again'));
  });
});
