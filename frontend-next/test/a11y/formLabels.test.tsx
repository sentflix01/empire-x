/**
 * Audit NB-072 (WCAG 2.2 SC 1.3.1, 1.3.5, 3.3.2, 4.1.2): fields that showed
 * only a placeholder now have a name that stays when the user types, and the
 * password fields say what they are for (autocomplete). NB-070: a mouse-only
 * control became a button.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({ entities: { Post: { create: vi.fn() } } }));
vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));
vi.mock('@/lib/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', full_name: 'Test User', email: 'test@example.com' }, logout: vi.fn(), refreshUser: vi.fn() }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
// eslint-disable-next-line @next/next/no-img-element -- test stand-in for next/image
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));

import AccountSettings from '@/components/profile/AccountSettings';
import CreatePostForm from '@/components/feed/CreatePostForm';
import GuestSignUpPrompt from '@/components/feed/GuestSignUpPrompt';

function openSection(name: RegExp) {
  render(<AccountSettings />);
  fireEvent.click(screen.getByTitle('Account Settings'));
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('account settings fields (NB-072)', () => {
  it('labels the password fields and gives each its autocomplete purpose', () => {
    openSection(/Change Password/);
    const current = screen.getByLabelText('Current password') as HTMLInputElement;
    const next = screen.getByLabelText('New password') as HTMLInputElement;
    const confirm = screen.getByLabelText('Confirm new password') as HTMLInputElement;
    expect(current.autocomplete).toBe('current-password');
    expect(next.autocomplete).toBe('new-password');
    expect(confirm.autocomplete).toBe('new-password');
    expect(current.getAttribute('placeholder')).toBeNull();
  });

  it('names the show-password buttons, which do not submit', () => {
    openSection(/Change Password/);
    const toggles = screen.getAllByRole('button', { name: 'Show password' });
    expect(toggles).toHaveLength(2);
    for (const b of toggles) expect(b.getAttribute('type')).toBe('button');
    fireEvent.click(toggles[0]);
    expect(screen.getByRole('button', { name: 'Hide password' }).getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByLabelText('Current password') as HTMLInputElement).type).toBe('text');
  });

  it('labels the display name field', () => {
    openSection(/Change Display Name/);
    expect((screen.getByLabelText('Display name') as HTMLInputElement).autocomplete).toBe('name');
  });
});

describe('post composer (NB-072)', () => {
  it('has a name, not only a placeholder', () => {
    render(<CreatePostForm user={{ id: 'u1', full_name: 'Abebe' } as never} onPostCreated={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: "What's happening?" })).toBeTruthy();
  });
});

describe('guest sign-up sheet (NB-070)', () => {
  it('closes with Escape; its backdrop is hidden from assistive technology', () => {
    const onClose = vi.fn();
    const { container } = render(<GuestSignUpPrompt onClose={onClose} />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
