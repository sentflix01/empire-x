/** The quick profile view is a named dialog with keyboard focus inside (audit NB-332). */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock('@/lib/api/auth', () => ({ auth: { me: vi.fn().mockResolvedValue(null) } }));
vi.mock('@/lib/api/entities', () => ({ entities: new Proxy({}, { get: () => ({ filter: vi.fn().mockResolvedValue([]) }) }) }));
vi.mock('@/lib/api/batchedLookups', () => ({
  loadUserProfiles: vi.fn().mockResolvedValue([{ user_id: 'u1', display_name: 'Hana' }]),
  loadOwnerBusinesses: vi.fn().mockResolvedValue([]),
}));

import ProfilePeek from '@/components/profile/ProfilePeek';

describe('ProfilePeek', () => {
  it('is named after the person, takes focus, and closes on Escape and on the backdrop', async () => {
    const onClose = vi.fn();
    render(<ProfilePeek authorId="u1" authorName="Hana" initialView="personal" onClose={onClose} />);
    const dialog = await screen.findByRole('dialog', { name: 'Hana' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
