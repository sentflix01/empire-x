/** The pieces around the menus in Amharic, with the real translation files: guide button, notifications, skip link, failed section. */
import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const who = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, get: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/notifications', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: who.user, authChecked: true, isLoadingAuth: false }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/socket', () => ({ connectSocket: vi.fn(), getSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: who.get, put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/components/GlobalErrorReporter', () => ({ reportClientError: vi.fn() }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import AiAssistant from '@/components/AiAssistant';
import ErrorBoundary from '@/components/ErrorBoundary';
import SkipLink from '@/components/SkipLink';
import { fromNow } from '@/lib/date';
import Notifications from '@/views/Notifications';

const english = () => {
  const labels = [...document.querySelectorAll('[aria-label], [title]')].flatMap((el) => [el.getAttribute('aria-label') ?? '', el.getAttribute('title') ?? '']);
  return [document.body.textContent ?? '', ...labels].join(' ').match(/[A-Za-z]{2,}/g);
};
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

beforeEach(async () => {
  who.user = { id: 'u1' };
  localStorage.setItem('nodbusiness_page_guide_enabled', 'true');
  who.get.mockReset().mockResolvedValue({ data: [] });
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('around the menus, in Amharic', () => {
  it('names the Page guide button by the words on it', async () => {
    who.user = null; // a signed-in person has the + button there instead
    render(<AiAssistant />);
    const guide = await screen.findByRole('button', { name: am.tours.launcher });
    expect(guide.textContent?.trim()).toBe(am.tours.launcher);
    expect(guide).toHaveAttribute('title', am.tours.launcherMove);
  });

  it('lists notifications by day, with Amharic days and times', async () => {
    who.get.mockResolvedValue({ data: [1, 60 * 24 * 5, 60 * 24 * 40].map((minutes, i) => ({ id: `n${i}`, title: 'ሰላም', type: 'like', created_at: ago(minutes), is_read: i > 0 })) });
    render(<Notifications />);
    expect(await screen.findByLabelText(am.notifications.unread)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: am.notifications.showOlder })).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('asks a guest to sign in', async () => {
    who.user = null;
    render(<Notifications />);
    expect(await screen.findByText(am.notifications.signInTitle)).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('shows the skip link and a failed section', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Broken = () => { throw new Error('x'); };
    render(<><SkipLink /><ErrorBoundary><Broken /></ErrorBoundary></>);
    expect(screen.getByRole('link', { name: am.shell.skipToContent })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('button', { name: am.shell.tryAgain })).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('says how long ago in the chosen language; English is unchanged', async () => {
    const times = [0, 5, 60 * 3, 60 * 24 * 2].map(ago);
    expect(times.map(fromNow)[0]).toBe(am.common.justNow);
    for (const time of times) expect(fromNow(time)).not.toMatch(/[A-Za-z]/);
    expect(fromNow(ago(5))).toContain('5');
    await i18n.changeLanguage('en');
    expect(times.map(fromNow)).toEqual(['less than a minute ago', '5 minutes ago', 'about 3 hours ago', '2 days ago']);
  });
});
