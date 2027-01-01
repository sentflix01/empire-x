/**
 * The quick actions button and its menu (DECISIONS 2026-12-30, "Quick actions button", and 2026-12-31).
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const state = vi.hoisted(() => ({
  pathname: '/marketplace',
  user: { id: 'u1', has_business: true } as { id: string; has_business?: boolean } | null,
  flags: {} as Record<string, boolean>,
  unread: 0,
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
vi.mock('@/lib/useMessagesBadge', () => ({ useKnownUnreadChats: () => state.unread }));
vi.mock('@/lib/postStory', () => ({ postStory: state.postStory, STORY_ADDED_EVENT: 'nodbusiness:story-added' }));
vi.mock('@/lib/api/businessOverview', async (original) => ({ ...(await original<object>()), fetchBusinessOverview: state.overview }));

import AiAssistant from '@/components/AiAssistant';
import { takePageAction } from '@/lib/quickActions';

const plus = () => screen.getByRole('button', { name: /^quickActions\.title/ });
const openMenu = () => { fireEvent.click(plus()); return screen.getByRole('dialog', { name: 'quickActions.title' }); };
const links = (menu: HTMLElement) => within(menu).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
type Extra = { sections?: string[]; state?: string; live?: boolean };
const rows = (menu: HTMLElement) => within(menu).getAllByRole('listitem').map((li) => li.textContent);
import { LAUNCHER_RING } from '@/lib/launcherStyle';
const shop = (id: string, website: string | null, { sections = [], state: website_state = website ? 'live' : 'no_website', live = true }: Extra = {}) => (
  { id, name: id, live, website_state, website: website ? { id: `id-${website}`, slug: website, section_types: sections } : null });
const owns = (businesses: ReturnType<typeof shop>[], products = 3) => state.overview.mockResolvedValue({ businesses, products });
const story = () => screen.getByTestId('quick-story-file');
const addFile = () => { const file = new File(['x'], 'x.png', { type: 'image/png' }); fireEvent.change(story(), { target: { files: [file] } }); return file; };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('nodbusiness_page_guide_enabled', 'true');
  Object.assign(state, { pathname: '/marketplace', user: { id: 'u1', has_business: true }, flags: {}, unread: 0 });
  state.overview.mockReset();
  owns([shop('Cafe', 'cafe')]);
  state.postStory.mockReset().mockResolvedValue(undefined);
  takePageAction('post'); takePageAction('message');
});
afterEach(cleanup);

describe('quick actions menu', () => {
  it('gives an owner their site, messages, product, story and list, shortest words first', async () => {
    render(<AiAssistant />);
    const menu = openMenu();
    expect(menu).toHaveAttribute('aria-modal', 'true');
    await within(menu).findByText('business.products');
    // The list said "Products & services" when the menu opened: it keeps its place while open...
    expect(rows(menu)).toEqual(['nav.messages', 'profile.viewSite', 'myBusiness.addProduct', 'quickActions.addBusinessStory', 'business.products']);
    fireEvent.keyDown(menu, { key: 'Escape' });
    // ...and takes its own the next time.
    const again = openMenu();
    expect(rows(again)).toEqual(['nav.messages', 'profile.viewSite', 'business.products', 'myBusiness.addProduct', 'quickActions.addBusinessStory']);
    expect(links(again)).toEqual([
      ['nav.messages', '/messages'],
      ['profile.viewSite', '/showroom/cafe?view=visitor'],
      ['business.products', '/business/inventory'],
      ['myBusiness.addProduct', '/products/create'],
    ]);
  });

  it('shows the unread chats on Messages', () => {
    state.unread = 12;
    render(<AiAssistant />);
    expect(plus()).toHaveAccessibleName('quickActions.title');
    expect(within(openMenu()).getByRole('link', { name: /^nav\.messages ?, quickActions\.unread 9\+/ })).toBeInTheDocument();
  });

  it('names the list after what the owner has', async () => {
    const services = { sections: ['hero', 'services'] };
    owns([shop('Salon', 'salon', services)], 0);
    render(<AiAssistant />);
    let menu = openMenu();
    expect((await within(menu).findByText('quickActions.services')).closest('a')).toHaveAttribute('href', '/showroom/create?edit=id-salon&section=services');
    fireEvent.keyDown(menu, { key: 'Escape' });

    owns([shop('Salon', 'salon', services), shop('Cafe', 'cafe'), shop('Gone', 'gone', { ...services, state: 'taken_down' })], 2);
    menu = openMenu();
    fireEvent.click(await within(menu).findByRole('button', { name: 'quickActions.productsAndServices' }));
    expect(within(menu).getByText('quickActions.productsOrServices')).toBeInTheDocument();
    expect(links(menu)).toEqual([
      ['business.products', '/business/inventory'],
      ['quickActions.servicesOf Salon', '/showroom/create?edit=id-salon&section=services'],
    ]);
  });

  it.each([
    ['none', shop('Cafe', null), 'myBusiness.makeWebsite', '/showroom/create?step=3'],
    ['a draft', shop('Cafe', 'cafe', { state: 'draft' }), 'quickActions.finishDraft', '/showroom/create?edit=id-cafe'],
    ['one taken down', shop('Cafe', 'cafe', { state: 'taken_down' }), 'quickActions.takenDown', '/showrooms/id-cafe'],
  ])('with %s for a website, says what to do instead', async (_name, business, label, href) => {
    owns([business]);
    render(<AiAssistant />);
    expect((await within(openMenu()).findByText(label)).closest('a')).toHaveAttribute('href', href);
  });

  it('posts the story as the business', async () => {
    render(<AiAssistant />);
    const menu = openMenu();
    await within(menu).findByText('business.products');
    const picker = vi.spyOn(story(), 'click');
    fireEvent.click(within(menu).getByRole('button', { name: 'quickActions.addBusinessStory' }));
    expect(picker).toHaveBeenCalledTimes(1);
    const file = addFile();
    await waitFor(() => expect(state.postStory).toHaveBeenCalledWith(file, 'Cafe'));
  });

  it('asks which business a story is for, and offers the plan where nobody would see it', async () => {
    owns([shop('Cafe', 'cafe'), shop('Salon', 'salon', { live: false })]);
    render(<AiAssistant />);
    const menu = openMenu();
    await within(menu).findByText('business.products');
    fireEvent.click(within(menu).getByRole('button', { name: 'quickActions.addBusinessStory' }));
    expect(links(menu)).toEqual([['quickActions.nameNeedsPlan Salon', '/business/subscription?businessId=Salon']]);
    fireEvent.click(within(menu).getByRole('button', { name: 'Cafe' }));
    const file = addFile();
    await waitFor(() => expect(state.postStory).toHaveBeenCalledWith(file, 'Cafe'));
  });

  it('never posts a business story as the person while the businesses are unknown', async () => {
    state.overview.mockReturnValue(new Promise(() => undefined));
    render(<AiAssistant />);
    const menu = openMenu();
    const picker = vi.spyOn(story(), 'click');
    fireEvent.click(within(menu).getByRole('button', { name: 'quickActions.addBusinessStory' }));
    expect(picker).not.toHaveBeenCalled();
    expect(within(menu).getByText('quickActions.loading')).toBeInTheDocument();
  });

  it('gives someone without a business post, story, message and starting one, and asks for no overview', () => {
    state.user = { id: 'u1', has_business: false };
    render(<AiAssistant />);
    const menu = openMenu();
    expect(links(menu)).toEqual([
      ['myBusiness.start', '/business/create'],
      ['quickActions.createPost', '/feed'],
      ['messages.newMessageLabel', '/messages'],
    ]);
    expect(rows(menu)).toEqual(['myBusiness.start', 'quickActions.addStory', 'quickActions.createPost', 'messages.newMessageLabel']);
    expect(within(menu).getByRole('button', { name: 'quickActions.addStory' })).toBeInTheDocument();
    expect(state.overview).not.toHaveBeenCalled();
  });

  it('leaves the story out while stories are off', () => {
    state.user = { id: 'u1', has_business: false };
    state.flags = { stories: false };
    render(<AiAssistant />);
    expect(within(openMenu()).queryByText('quickActions.addStory')).toBeNull();
  });

  it('asks which site to view when there are several, and Back returns', async () => {
    owns([shop('Cafe', 'cafe'), shop('Salon', null), shop('Gym', 'gym', { state: 'draft' })]);
    render(<AiAssistant />);
    const menu = openMenu();
    await within(menu).findByText('business.products');
    fireEvent.click(within(menu).getByRole('button', { name: 'profile.viewSite' }));
    expect(within(menu).getByText('quickActions.whichBusiness')).toBeInTheDocument();
    expect(links(menu)).toEqual([
      ['Cafe', '/showroom/cafe?view=visitor'],
      ['quickActions.noWebsiteYet Salon', '/showroom/create?step=3'],
      ['quickActions.draftOf Gym', '/showroom/create?edit=id-gym'],
    ]);
    expect(within(menu).getByText('Cafe').closest('a')).toHaveFocus();
    fireEvent.click(within(menu).getByRole('button', { name: 'quickActions.back' }));
    expect(within(menu).getByText('nav.messages')).toBeInTheDocument();
  });

  it('says so when the businesses cannot be loaded, and tries again', async () => {
    state.overview.mockRejectedValueOnce(new Error('offline'));
    render(<AiAssistant />);
    const menu = openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: 'profile.viewSite' }));
    expect(await within(menu).findByText('quickActions.loadFailed')).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', { name: 'common.retry' }));
    expect((await within(menu).findByText('Cafe')).closest('a')).toHaveAttribute('href', '/showroom/cafe?view=visitor');
  });

  it('gives an owner whose businesses are all gone the menu for people without one', async () => {
    owns([]);
    render(<AiAssistant />);
    expect(await within(openMenu()).findByText('myBusiness.start')).toBeInTheDocument();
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
    expect(state.postStory).toHaveBeenCalledWith(file, null);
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
    expect(plus().className).toContain(LAUNCHER_RING); // the emblem's white ring (owner, 1 Jan 2027)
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
