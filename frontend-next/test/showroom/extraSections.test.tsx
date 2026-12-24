/** The nine Free and Premium sections added on 24 Dec 2026 (DECISIONS), as visitors and owners see them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ default: { get }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));

import SectionRenderer from '@/components/showroom/SectionRenderer';
import { daysUntil } from '@/lib/countdown';
import { paymentPlan, planRules } from '@/lib/paymentPlan';
import { safeHref, siteFile } from '@/lib/siteFiles';

const draw = (section: Record<string, unknown>, props: Record<string, unknown> = {}) =>
  render(<SectionRenderer section={section} sectionIndex={2} showroomId="site-1" ctaTarget="#section-1" {...props} />);

beforeEach(() => { get.mockReset(); get.mockResolvedValue({ data: {} }); });
afterEach(() => vi.useRealTimers());

describe('links and files', () => {
  it('opens only web addresses and own paths', () => {
    expect(safeHref('https://example.test/a.pdf')).toBe('https://example.test/a.pdf');
    expect(safeHref('/uploads/a.pdf')).toBe('/uploads/a.pdf');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//evil.test', '/\\evil.test', 'example.test', '']) expect(safeHref(bad)).toBeNull();
    expect(siteFile('https://x.test/menu.pdf?v=1')).toEqual({ url: 'https://x.test/menu.pdf?v=1', kind: 'PDF' });
  });

  it('a button without a safe link goes to what the business sells', () => {
    draw({ type: 'free_text', freeText: 'Words', freeBtn: 'More', freeLink: 'javascript:alert(1)' });
    expect(screen.getByRole('link', { name: 'More' })).toHaveAttribute('href', '#section-1');
  });

  it('visitors see only downloads with a file; the owner sees what is missing', () => {
    const s = { type: 'downloads', files: [{ name: 'Menu', file: 'https://x.test/menu.pdf' }, { name: 'Form' }] };
    const { unmount } = draw(s);
    expect(screen.getByRole('link', { name: /Open PDF.*Menu/ })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText('Form')).toBeNull();
    unmount();
    draw(s, { preview: true });
    expect(screen.getByText('Form')).toBeInTheDocument();
  });
});

describe('countdown', () => {
  it('counts whole days in Ethiopian time', () => {
    expect(daysUntil('2027-01-07', new Date('2026-12-31T20:59:00Z'))).toBe(7); // still 31 Dec in Addis Ababa
    expect(daysUntil('2027-01-07', new Date('2026-12-31T21:01:00Z'))).toBe(6); // already 1 Jan there
    expect(daysUntil('2027-02-31')).toBeNull();
    expect(daysUntil('soon')).toBeNull();
  });

  it('hides after the day, or shows the words for after it', () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z') });
    const { container, unmount } = draw({ type: 'countdown', countTitle: 'Sale', countDate: '2026-12-25' });
    expect(screen.getByTestId('countdown-days')).toHaveTextContent('1');
    act(() => { vi.advanceTimersByTime(2 * 86_400_000); });
    expect(container).toBeEmptyDOMElement();
    unmount();
    draw({ type: 'countdown', countTitle: 'Opening', countDate: '2026-12-25', countDone: 'We are open!' });
    expect(screen.getByRole('heading', { name: 'We are open!' })).toBeInTheDocument();
    expect(screen.queryByText('Opening')).toBeNull();
  });
});

describe('payment plan', () => {
  it('adds the extra once to the amount left, and the parts make the total', () => {
    expect(paymentPlan(1_200_000, 30, 24, 10)).toEqual({ deposit: 360_000, extra: 84_000, monthly: 38_500, total: 1_284_000 });
    expect(planRules({ ppPrice: '1,200,000 ETB', ppDeposit: '30%', ppMonths: '24' })).toEqual({ price: 1_200_000, minDeposit: 30, maxMonths: 24, extra: 0, currency: 'ETB' });
    for (const words of ['1,200,000 birr', 'Br. 1,200,000', '1 200 000 ብር', 'from ETB 1,200,000']) expect(planRules({ ppPrice: words })).toMatchObject({ price: 1_200_000, currency: 'ETB' });
    expect(planRules({ ppPrice: '900.50 usd' })).toMatchObject({ price: 900.5, currency: 'USD' });
    expect(planRules({ ppPrice: '$900', ppDeposit: '500', ppMonths: '0', ppExtra: '-3' })).toMatchObject({ price: 900, minDeposit: 90, maxMonths: 1, currency: '$' });
  });

  it('works out the visitor’s own choice and never goes below the owner’s deposit', () => {
    draw({ type: 'payment_plan', ppPrice: '100,000 ETB', ppDeposit: '20', ppMonths: '10' });
    expect(screen.getByTestId('plan-result')).toHaveTextContent('8,000 ETB');
    const [deposit, months] = screen.getAllByRole('slider');
    expect(deposit).toHaveAttribute('min', '20');
    fireEvent.change(deposit, { target: { value: '50' } });
    fireEvent.change(months, { target: { value: '5' } });
    expect(screen.getByTestId('plan-result')).toHaveTextContent('10,000 ETB');
  });
});

describe('tables', () => {
  it('leaves out columns nobody filled and marks headings', () => {
    draw({ type: 'info_table', tableTitle: 'Sizes', tableCol1: 'Size', tableCol2: 'Chest', tableRows: [{ c1: 'M', c2: '96 cm' }] });
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Size', 'Chest']);
    expect(screen.getByRole('region', { name: 'Sizes' })).toHaveAttribute('tabindex', '0');
  });
  it('compares two choices and keeps Yes and No as words', () => {
    draw({ type: 'compare', compareName1: 'Basic', compareName2: 'Full', compareRows: [{ name: 'Album', a: 'No', b: 'Yes' }] });
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getByRole('rowheader', { name: 'Album' })).toBeInTheDocument();
    expect(screen.getByText('Yes')).toBeInTheDocument();
  });
});

describe('latest news', () => {
  const posts = [1, 2, 3, 4].map((n) => ({ id: `p${n}`, content: `Post ${n}`, created_at: `2026-12-2${n}T08:00:00Z`, post_type: n === 4 ? 'poll' : 'text' }));

  it('asks the site for its news and is not drawn when there is none', async () => {
    get.mockResolvedValue({ data: { posts: [] } });
    const { container } = draw({ type: 'latest_news' });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/showrooms/site-1/news'));
    expect(container).toBeEmptyDOMElement();
  });

  it('tells the owner in Studio that everyone can read the posts, and leaves polls out', async () => {
    get.mockResolvedValue({ data: { posts } });
    draw({ type: 'latest_news' }, { preview: true, showroomId: null });
    expect(await screen.findByText('Post 3')).toBeInTheDocument();
    expect(screen.queryByText('Post 4')).toBeNull();
    expect(screen.getByText(/people without an account/)).toBeInTheDocument();
  });
});

it('an unfilled new section is hidden from visitors', () => {
  for (const type of ['free_text', 'good_to_know', 'info_table', 'downloads', 'countdown', 'compare', 'journey', 'payment_plan']) {
    const { container, unmount } = draw({ type });
    expect(container, type).toBeEmptyDOMElement();
    unmount();
  }
});
