/**
 * The guide lists only steps whose control is on the page (page guide audit
 * PG-1 to PG-3, 29 Dec 2026): it used to wait two seconds on each missing one,
 * over a dark screen, and Back could not get past them.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn() }));
const nav = vi.hoisted(() => ({ pathname: '/cart' }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

import PageGuide from '@/components/PageGuide';

const open = () => fireEvent.click(screen.getAllByRole('button', { name: 'Page guide' })[0]);
const title = () => screen.getByRole('dialog').querySelector('h2')?.textContent;
const count = () => screen.getByText(/^\d+ \/ \d+$/).textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  http.get.mockReset().mockResolvedValue({ data: { enabled_for_user: false } });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); delete (HTMLElement.prototype as Partial<HTMLElement>).checkVisibility; });

describe('page guide steps', () => {
  it('counts and shows only what is on the page, and Back works', () => {
    nav.pathname = '/orders';
    render(<><h1 data-page-guide="orders-header">Orders</h1><div data-page-guide="orders-list">List</div><PageGuide /></>);
    open();
    expect([title(), count()]).toEqual(['Your orders', '1 / 3']);
    press('Next');
    expect([title(), count()]).toEqual(['Order cards', '2 / 3']);
    press('Next');
    expect([title(), count()]).toEqual(['Orders tour done', '3 / 3']);
    press('Back');
    expect([title(), count()]).toEqual(['Order cards', '2 / 3']);
    press('Next');
    press('Finish');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves out a control that is hidden, such as the computer version on a phone', () => {
    nav.pathname = '/orders';
    HTMLElement.prototype.checkVisibility = function (this: HTMLElement) { return this.dataset.off === undefined; };
    render(<><h1 data-page-guide="orders-header">Orders</h1><div data-off="" data-page-guide="orders-tabs">Tabs</div><PageGuide /></>);
    open();
    expect(count()).toBe('1 / 2');
    press('Next');
    expect(title()).toBe('Orders tour done');
  });

  it('shows the general steps at once on a page whose own steps are not there', () => {
    nav.pathname = '/analytics';
    render(<><header data-page-guide="app-header">Top</header><main data-page-guide="main-content"><h1>Analytics</h1></main><PageGuide /></>);
    open();
    expect([title(), count()]).toEqual(['Platform header', '1 / 2']);
  });

  it('says so at once when there is nothing to point at, instead of a dark screen', async () => {
    nav.pathname = '/track';
    render(<><main>Track</main><PageGuide /></>);
    open();
    expect([title(), count()]).toEqual(['No guide here yet', '1 / 1']);
    expect(screen.getByRole('dialog').style.opacity).toBe('');
    expect(document.querySelectorAll('#page-guide-mask rect')).toHaveLength(1);
  });

  it('adds a part that loads later and moves on when the open one leaves the page', async () => {
    nav.pathname = '/orders';
    const page = (parts: string[]) => <>{parts.map((x) => <div key={x} data-page-guide={x}>{x}</div>)}<PageGuide /></>;
    const { rerender } = render(page(['orders-header']));
    open();
    expect(count()).toBe('1 / 2');
    rerender(page(['orders-header', 'orders-tabs', 'orders-list']));
    expect(await screen.findByText('1 / 4')).toBeTruthy();
    press('Next');
    expect(title()).toBe('Buyer and seller tabs');
    rerender(page(['orders-header', 'orders-list']));
    expect(await screen.findByRole('heading', { name: 'Order cards' })).toBeTruthy();
  });

  it('talks about saving, not about something already done, when editing', () => {
    for (const [path, target, words] of [
      ['/business/edit', 'biz-create-submit', /tap Update Business/],
      ['/products/edit', 'product-create-publish', /tap Update Product/],
      ['/business/create', 'biz-create-submit', /tap Create Business/],
    ] as const) {
      nav.pathname = path;
      const view = render(<><div data-page-guide={target}>Form</div><PageGuide /></>);
      open();
      expect(screen.getByRole('dialog').textContent).toMatch(words);
      view.unmount();
    }
  });

  it('explains a page that shows only a message instead of saying there is no guide', () => {
    nav.pathname = '/showroom/gone';
    render(<><h1 data-page-guide="page-notice">This website is unavailable</h1><a href="/" data-page-guide="page-notice-action">Go Home</a><PageGuide /></>);
    open();
    expect([title(), count()]).toEqual(['Read this first', '1 / 2']);
    press('Next');
    expect(title()).toBe('What you can do');
  });

  it('tells the page it is starting, so a menu over the page can close', () => {
    nav.pathname = '/orders';
    const heard = vi.fn();
    window.addEventListener('nodbusiness:page-guide-open', heard);
    render(<><h1 data-page-guide="orders-header">Orders</h1><PageGuide /></>);
    open();
    window.removeEventListener('nodbusiness:page-guide-open', heard);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('starts with the form the person opened inside a page', () => {
    nav.pathname = '/orders';
    render(<><h1 data-page-guide="orders-header">Orders</h1><div data-page-guide="page-form">Name</div><button data-page-guide="page-form-save">Save</button><PageGuide /></>);
    open();
    expect([title(), count()]).toEqual(['Fill this in', '1 / 4']);
    press('Next');
    expect(title()).toBe('When you are done');
    press('Next');
    expect(title()).toBe('Your orders');
  });
});
