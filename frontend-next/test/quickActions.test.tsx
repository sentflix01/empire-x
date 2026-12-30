/**
 * The quick actions button and its menu (DECISIONS 2026-12-30, "Quick actions button").
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const state = vi.hoisted(() => ({
  pathname: '/marketplace',
  user: { id: 'u1', has_business: true } as { id: string; has_business?: boolean } | null,
  flags: {} as Record<string, boolean>,
  waiting: 0,
  overview: vi.fn(),
  postStory: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));
vi.mock('next/link', () => ({
  default: ({ href, children, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} onClick={(e) => { e.preventDefault(); onClick?.(e); }} {...rest}>{children}</a>
  ),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, o?: { count?: number; name?: string }) => (o?.count !== undefined ? `${key} ${o.count}` : o?.name ? `${key} ${o.name}` : key), i18n: { language: 'en' } }),
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (route: string, fallback: boolean) => state.flags[route] ?? fallback }));
vi.mock('@/lib/useBusinessWaiting', () => ({ useKnownBusinessWaiting: () => state.waiting }));
vi.mock('@/lib/postStory', () => ({ postStory: state.postStory, STORY_ADDED_EVENT: 'nodbusiness:story-added' }));
vi.mock('@/lib/api/businessOverview', async (original) => ({ ...(await original<object>()), fetchBusinessOverview: state.overview }));

import AiAssistant from '@/components/AiAssistant';
import { takePageAction } from '@/lib/quickActions';

const plus = () => screen.getByRole('button', { name: /^quickActions\.title/ });
const openMenu = () => { fireEvent.click(plus()); return screen.getByRole('dialog', { name: 'quickActions.title' }); };
const links = (menu: HTMLElement) => within(menu).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
const shop = (id: string, website: string | null) => ({ id, name: id, website: website ? { id: website, slug: null, section_types: [] } : null });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('nodbusiness_page_guide_enabled', 'true');
  Object.assign(state, { pathname: '/marketplace', user: { id: 'u1', has_business: true }, flags: {}, waiting: 0 });
  state.overview.mockReset().mockResolvedValue({ businesses: [shop('Cafe', 'site 1')] });
  state.postStory.mockReset().mockResolvedValue(undefined);
  takePageAction('post'); takePageAction('message');
});
afterEach(cleanup);

describe('quick actions menu', () => {
  it('gives an owner orders, product, post, website and analytics', async () => {
    render(<AiAssistant />);
    const menu = openMenu();
    expect(menu).toHaveAttribute('aria-modal', 'true');
    await waitFor(() => expect(links(menu)).toEqual([
      ['nav.orders', '/orders?tab=selling'],
      ['myBusiness.addProduct', '/products/create'],
      ['quickActions.createPost', '/feed'],
      ['myBusiness.editWebsite', '/showroom/create?edit=site%201'],
      ['common.analytics', '/analytics'],
    ]));
  });

  it('shows the number waiting, and Orders opens exactly those orders', () => {
    state.waiting = 12;
    render(<AiAssistant />);
    expect(plus()).toHaveAccessibleName('quickActions.title, myBusiness.cardWaiting 9+');
    expect(plus().textContent).toBe('9+');
    const orders = within(openMenu()).getByRole('link', { name: /^nav\.orders ?, myBusiness\.cardWaiting 9\+/ });
    expect(orders).toHaveAttribute('href', '/orders?tab=selling&todo=waiting');
  });

  it('gives someone without a business post, story, message and starting one, and asks for no overview', () => {
    state.user = { id: 'u1', has_business: false };
    render(<AiAssistant />);
    const menu = openMenu();
    expect(links(menu)).toEqual([
      ['quickActions.createPost', '/feed'],
      ['messages.newMessageLabel', '/messages'],
      ['myBusiness.start', '/business/create'],
    ]);
    expect(within(menu).getByRole('button', { name: 'quickActions.addStory' })).toBeInTheDocument();
    expect(state.overview).not.toHaveBeenCalled();
  });

  it('leaves the story out while stories are off', () => {
    state.user = { id: 'u1', has_business: false };
    state.flags = { stories: false };
    render(<AiAssistant />);
    expect(within(openMenu()).queryByText('quickActions.addStory')).toBeNull();
  });

  it('asks which business when there are several, and Back returns', async () => {
    state.overview.mockResolvedValue({ businesses: [shop('Cafe', 's1'), shop('Salon', null)] });
    render(<AiAssistant />);
    const menu = openMenu();
    fireEvent.click(await within(menu).findByRole('button', { name: 'myBusiness.editWebsite' }));
    expect(links(menu)).toEqual([['Cafe', '/showroom/create?edit=s1'], ['quickActions.noWebsiteYet Salon', '/showroom/create?step=3']]);
    expect(within(menu).getByText('Cafe').closest('a')).toHaveFocus();
    fireEvent.click(within(menu).getByRole('button', { name: 'quickActions.back' }));
    expect(within(menu).getByText('nav.orders')).toBeInTheDocument();
  });

  it('opens My business for the website when the businesses cannot be loaded', async () => {
    state.overview.mockRejectedValue(new Error('offline'));
    render(<AiAssistant />);
    const menu = openMenu();
    await waitFor(() => expect(state.overview).toHaveBeenCalled());
    expect(within(menu).getByText('myBusiness.editWebsite').closest('a')).toHaveAttribute('href', '/business');
  });

  it('starts the page guide only after the menu has closed, and focus is back on the button', async () => {
    const guide = vi.fn(() => { expect(screen.queryByRole('dialog')).toBeNull(); });
    window.addEventListener('nodbusiness:open-page-guide', guide);
    render(<AiAssistant />);
    fireEvent.click(within(openMenu()).getByRole('button', { name: 'tours.launcher' }));
    await waitFor(() => expect(guide).toHaveBeenCalledTimes(1));
    expect(plus()).toHaveFocus();
    window.removeEventListener('nodbusiness:open-page-guide', guide);
  });

  it('leaves the request for the feed or Messages, taken once', async () => {
    state.user = { id: 'u1', has_business: false };
    render(<AiAssistant />);
    fireEvent.click(within(openMenu()).getByText('messages.newMessageLabel'));
    await waitFor(() => expect(takePageAction('message')).toBe(true));
    expect(takePageAction('message')).toBe(false);
    expect(takePageAction('post')).toBe(false);
  });

  it('adds a personal story from any page', async () => {
    state.user = { id: 'u1', has_business: false };
    const added = vi.fn();
    window.addEventListener('nodbusiness:story-added', added);
    render(<AiAssistant />);
    const input = screen.getByTestId('quick-story-file');
    const picker = vi.spyOn(input, 'click');
    fireEvent.click(within(openMenu()).getByRole('button', { name: 'quickActions.addStory' }));
    expect(picker).toHaveBeenCalledTimes(1);
    const file = new File(['x'], 'x.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(added).toHaveBeenCalledTimes(1));
    expect(state.postStory).toHaveBeenCalledWith(file);
    window.removeEventListener('nodbusiness:story-added', added);
  });

  it('closes with Escape and with the close button', async () => {
    render(<AiAssistant />);
    fireEvent.keyDown(openMenu(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(within(openMenu()).getByRole('button', { name: 'quickActions.close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('where the button shows', () => {
  const guideButton = () => screen.queryByRole('button', { name: 'Page guide' });
  it.each([
    ['guests', () => { state.user = null; }],
    ['the landing page', () => { state.pathname = '/landing'; }],
    ['Studio', () => { state.pathname = '/showroom/create'; }],
    ['everyone while the flag is off', () => { state.flags = { 'quick-actions': false }; }],
  ])('%s keep the Page guide button', (_name, arrange) => {
    arrange();
    render(<AiAssistant />);
    expect(guideButton()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^quickActions\.title/ })).toBeNull();
  });

  it('takes the Page guide button’s place, and the AI Assistant stays', () => {
    render(<AiAssistant />);
    expect(guideButton()).toBeNull();
    expect(plus()).toHaveAttribute('data-floating-launcher');
    expect(screen.getByRole('button', { name: 'ai.launcher' })).toBeInTheDocument();
  });

  it('dragging it does not open the menu', () => {
    render(<AiAssistant />);
    fireEvent.pointerDown(plus(), { button: 0, clientX: 300, clientY: 400 });
    fireEvent.pointerMove(window, { clientX: 200, clientY: 300 });
    fireEvent.pointerUp(window);
    fireEvent.click(plus());
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(plus());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
