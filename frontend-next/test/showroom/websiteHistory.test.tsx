/**
 * Website history in Studio (Step 14; flag website_history): the list, the
 * preview, Restore as unsaved changes, and Delete.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import React from 'react';
import { setSearchParams } from '../setup';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', is_demo: false } }) }));
const update = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Business: { filter: vi.fn().mockResolvedValue([{ id: 'b1', business_name: 'Selam' }]), update: vi.fn(), create: vi.fn() },
    Showroom: { create: vi.fn(), update },
    UserProfile: { filter: vi.fn().mockResolvedValue([]), update: vi.fn() },
  },
}));
const apiFetch = vi.hoisted(() => vi.fn());
const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch, default: http }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/components/showroom/BuilderForm', () => ({
  default: ({ formData, onChange }: { formData: Record<string, string>; onChange: (k: string, v: string) => void }) => (
    <label>One line<input aria-label="One line" value={formData.subtitle ?? ''} onChange={(e) => onChange('subtitle', e.target.value)} /></label>
  ),
}));
vi.mock('@/components/showroom/BuilderPreview', () => ({
  default: ({ formData, activeSections }: { formData: Record<string, string>; activeSections: string[] }) => <div data-testid="preview">{`${formData.subtitle} [${activeSections.join(',')}]`}<img alt="shop" src="https://cdn.example/gone.jpg" /></div>,
}));

import ShowroomCreate from '@/views/ShowroomCreate';
import { clearFeatureFlagCache } from '@/lib/useFeatureFlag';
import { planShort, readVersion } from '@/lib/websiteHistory';

const row = (words: string, extra: object[] = []) => ({
  title: 'Selam', category: 'Food', sections: JSON.stringify([{ type: 'hero', title: 'Selam', subtitle: words }, ...extra]),
});
const live = { id: 's1', status: 'published', business_id: 'b1', updated_at: '2026-12-22T10:00:00.000Z', ...row('Live words') };
const V2 = { id: 'v2', replaced_at: '2026-12-20T10:00:00.000Z', ...row('Second words') };
const V1 = { id: 'v1', replaced_at: '2026-12-10T10:00:00.000Z', ...row('First words', [{ type: 'about', aboutTitle: 'Our story' }]) };

let kept: Array<typeof V1>;
let plan: { tier: string; current_period_end: string | null };
const NEXT_YEAR = new Date(Date.now() + 300 * 86_400_000).toISOString();
let site: Record<string, unknown>;
const fail = new Set<string>();
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const no = (status: number) => ({ ok: false, status, json: async () => ({}) });
/** Studio picks its layout from the window when it cannot measure itself (as here). */
const screenIs = (size: 'desktop' | 'phone') => Object.defineProperty(window, 'matchMedia', { configurable: true, value: (q: string) => ({ matches: q.includes('min-width') === (size === 'desktop'), addEventListener: () => {}, removeEventListener: () => {} }) });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('nb_studio_form_hidden', '0');
  setSearchParams({ edit: 's1' });
  vi.clearAllMocks();
  clearFeatureFlagCache();
  fail.clear();
  kept = [V2, V1];
  site = live;
  plan = { tier: 'pro', current_period_end: NEXT_YEAR };
  http.get.mockResolvedValue({ data: { enabled_for_user: true } });
  apiFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/api/subscriptions/my')) return fail.has('GET plan') ? no(500) : ok(plan);
    const m = /\/versions(?:\/(\w+))?$/.exec(url);
    if (!m) return ok(url.endsWith('/external-sources') ? [] : site);
    if (fail.has(`${init?.method ?? 'GET'} ${m[1] ?? 'list'}`)) return no(500);
    if (!m[1]) return ok({ versions: kept.map(({ id, title, replaced_at }) => ({ id, title, replaced_at })) });
    const v = kept.find((x) => x.id === m[1]);
    if (!v) return no(404);
    if (init?.method === 'DELETE') { kept = kept.filter((x) => x !== v); return ok({ success: true }); }
    return ok(v);
  });
  screenIs('desktop');
});

const settle = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
async function openMenu() {
  render(<ShowroomCreate />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'More options' }));
}
async function openHistory() {
  await openMenu();
  fireEvent.click(screen.getByRole('button', { name: 'Website history' }));
  await settle();
  return screen.getByRole('dialog', { name: 'Website history' });
}
const words = () => (screen.getByLabelText('One line') as HTMLInputElement).value;

describe('website history', () => {
  it('lists the versions, newest first, and shows the newest beside them', async () => {
    const dialog = await openHistory();
    expect(within(dialog).getAllByRole('button', { name: /^Live until/ })).toHaveLength(2);
    expect(within(dialog).getByTestId('preview').textContent).toBe('Second words [hero]');
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Live until/ })[1]);
    await settle();
    expect(within(dialog).getByTestId('preview').textContent).toBe('First words [hero,about]');
  });

  it('Restore opens the version as unsaved changes, publishes nothing, and Undo brings the owner\'s work back', async () => {
    render(<ShowroomCreate />);
    await settle();
    fireEvent.change(screen.getByLabelText('One line'), { target: { value: 'Half-finished words' } });
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Website history' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Restore this version' }));
    await settle();
    expect(screen.queryByTestId('website-history')).toBeNull();
    expect(words()).toBe('Second words');
    expect(update).not.toHaveBeenCalled();
    expect(apiFetch.mock.calls.every(([, init]) => !init?.method)).toBe(true);
    expect(screen.getByTestId('studio-device-changes').textContent).toMatch(/Not live yet/);
    await waitFor(() => expect(screen.getByRole('button', { name: /^Update$/ })).toHaveFocus());
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(words()).toBe('Half-finished words');
  });

  it('Delete asks first, removes one version and leaves the site alone', async () => {
    const dialog = await openHistory();
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Delete the version/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(kept).toHaveLength(2);
    await waitFor(() => expect(within(dialog).getAllByRole('button', { name: /^Delete the version/ })[0]).toHaveFocus());
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Delete the version/, hidden: true })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete version' }));
    await settle();
    expect(kept).toEqual([V1]);
    await waitFor(() => expect(within(dialog).getAllByRole('button', { name: /^Live until/ })).toHaveLength(1));
    expect(within(dialog).getByTestId('preview').textContent).toBe('First words [hero,about]');
    expect(words()).toBe('Live words');
    await waitFor(() => expect(within(dialog).getByRole('heading', { name: 'Website history' })).toHaveFocus());
  });

  it('a failed Delete keeps the version and says so', async () => {
    fail.add('DELETE v2');
    const dialog = await openHistory();
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Delete the version/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete version' }));
    await settle();
    expect(toast.error).toHaveBeenCalledWith('Could not delete this version. Try again.');
    await waitFor(() => expect(within(dialog).getAllByRole('button', { name: /^Live until/ })).toHaveLength(2));
  });

  it('says so when there is nothing yet, and offers to try again when loading fails', async () => {
    fail.add('GET list');
    const dialog = await openHistory();
    expect(within(dialog).getByRole('alert').textContent).toMatch(/could not load/i);
    fail.clear();
    kept = [];
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    await settle();
    expect(dialog.textContent).toMatch(/No earlier versions yet/);
    expect(screen.queryByRole('button', { name: 'Restore this version' })).toBeNull();
  });

  it('cannot restore a version that did not load', async () => {
    fail.add('GET v2');
    const dialog = await openHistory();
    expect(within(dialog).getByRole('button', { name: 'Restore this version' })).toBeDisabled();
    fail.clear();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    await settle();
    expect(within(dialog).getByRole('button', { name: 'Restore this version' })).toBeEnabled();
  });

  it('a version pushed out meanwhile: loads the list again', async () => {
    const dialog = await openHistory();
    kept = [V2];
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Live until/ })[1]);
    await settle();
    expect(toast.info).toHaveBeenCalledWith('This version is no longer kept.');
    expect(within(dialog).getAllByRole('button', { name: /^Live until/ })).toHaveLength(1);
  });

  it('on a phone the list and the preview take turns, and Restore shows the page', async () => {
    screenIs('phone');
    const dialog = await openHistory();
    expect(within(dialog).queryByTestId('preview')).toBeNull();
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Live until/ })[1]);
    await settle();
    expect(within(dialog).queryAllByRole('button', { name: /^Live until/ })).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back to Website history' }));
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Live until/ })[1]);
    await settle();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore this version' }));
    await settle();
    expect(screen.getByRole('tab', { name: /Preview/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('preview').textContent).toBe('First words [hero,about]');
  });

  it('says when the business\'s plan no longer covers a version, and still lets it be restored', async () => {
    plan = { tier: 'freemium', current_period_end: null };
    kept = [{ id: 'v3', replaced_at: '2026-12-21T10:00:00.000Z', ...row('Third words', [{ type: 'booking' }]) }];
    const dialog = await openHistory();
    expect(within(dialog).getByText(/needs the Premium plan/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Restore this version' })).toBeEnabled();
  });

  it('says nothing about the plan when it is covered or not known', async () => {
    fail.add('GET plan');
    const dialog = await openHistory();
    expect(within(dialog).queryByText(/needs the/)).toBeNull();
  });

  it('counts the photos that no longer exist, for the version on screen only', async () => {
    const dialog = await openHistory();
    expect(within(dialog).queryByText(/could not be loaded/)).toBeNull();
    fireEvent.error(within(dialog).getByAltText('shop'));
    fireEvent.error(within(dialog).getByAltText('shop'));
    expect(within(dialog).getByText(/^1 photo in this version could not be loaded/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Live until/ })[1]);
    await settle();
    expect(within(dialog).queryByText(/could not be loaded/)).toBeNull();
  });

  it('is not offered for a new website', async () => {
    setSearchParams({ template: 'bakery', category: 'Food & Beverage' });
    await openMenu();
    expect(screen.queryByRole('button', { name: 'Website history' })).toBeNull();
  });

  it('is not offered with the flag off', async () => {
    http.get.mockImplementation((u: string) => Promise.resolve({ data: { enabled_for_user: !u.endsWith('/website-history') } }));
    await openMenu();
    expect(screen.queryByRole('button', { name: 'Website history' })).toBeNull();
  });
});

describe('reading a version', () => {
  const defaults = { subtitle: 'Template words', aboutTitle: 'About Us' };
  it('keeps the version\'s id and date out of the website, and fills gaps from the template', () => {
    const { formData, activeSections } = readVersion(V2, defaults);
    expect(formData).toMatchObject({ title: 'Selam', subtitle: 'Second words', aboutTitle: 'About Us' });
    expect(formData).not.toHaveProperty('id');
    expect(formData).not.toHaveProperty('replaced_at');
    expect(activeSections).toEqual(['hero']);
  });
  it('never puts the template\'s sections in a version that has none', () => {
    expect(readVersion({ ...V2, sections: '[]' }, defaults).activeSections).toEqual([]);
  });
  it('says which plan is missing, counts a lapsed plan as none, and Free covers the basic sections', () => {
    const six = ['hero', 'about', 'gallery', 'faq', 'contact', 'hours'];
    expect(planShort(six, { tier: 'premium', current_period_end: NEXT_YEAR })).toBeNull();
    // The type of a section decides, not how many there are.
    expect(planShort(six, { tier: 'freemium', current_period_end: null })).toBeNull();
    expect(planShort([...six, 'offer'], { tier: 'freemium', current_period_end: null })).toBe('Premium');
    expect(planShort([...six, 'offer'], { tier: 'freemium', current_period_end: null }, undefined, ['offer'])).toBeNull();
    expect(planShort([...six, 'rooms'], { tier: 'premium', current_period_end: NEXT_YEAR })).toBe('Pro');
    expect(planShort([...six, 'rooms'], { tier: 'premium', current_period_end: NEXT_YEAR }, undefined, ['rooms'])).toBeNull();
    expect(planShort(['hero'], { tier: 'pro', current_period_end: '2026-01-01T00:00:00Z' })).toBeNull();
    expect(planShort(['hero', 'live_location_tracking'], { tier: 'pro', current_period_end: '2026-01-01T00:00:00Z' })).toBe('Pro');
    expect(planShort(['hero'], { tier: 'freemium', current_period_end: null })).toBeNull();
  });
});
