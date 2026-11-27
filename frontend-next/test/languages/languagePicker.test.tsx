/**
 * Top-bar language picker (language_picker, DECISIONS 2026-11-26).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

const toastFn = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: toastFn }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('next/image', () => ({ default: (props: Record<string, unknown>) => <span data-flag={String(props.src)} /> }));
const coder = vi.hoisted(() => ({ iso1A2Code: vi.fn(() => 'KE') }));
vi.mock('@rapideditor/country-coder', () => coder);

import LanguagePicker from '@/components/i18n/LanguagePicker';

// jsdom has no layout: cmdk scrolls the active option into view, Radix measures the popover.
Element.prototype.scrollIntoView = function scrollIntoView() {};
globalThis.ResizeObserver ||= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const net = vi.hoisted(() => ({ country: null as string | null }));

function setGeo(opts: { permission?: PermissionState; position?: { latitude: number; longitude: number }; errorCode?: number }) {
  const getCurrentPosition = vi.fn((ok: PositionCallback, fail: PositionErrorCallback) => {
    if (opts.position) ok({ coords: opts.position } as GeolocationPosition);
    else fail({ code: opts.errorCode ?? 2 } as GeolocationPositionError);
  });
  Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
  Object.defineProperty(window.navigator, 'permissions', {
    configurable: true,
    value: opts.permission ? { query: vi.fn().mockResolvedValue({ state: opts.permission }) } : undefined,
  });
  return getCurrentPosition;
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  net.country = null;
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ country: net.country }) })));
  setGeo({});
  toastFn.mockReset();
  coder.iso1A2Code.mockClear();
  Object.defineProperty(window.navigator, 'languages', { configurable: true, get: () => ['en-US'] });
  await act(async () => { await i18n.changeLanguage('en'); });
});

async function openPicker(props: { profileLocation?: string } = {}) {
  render(<LanguagePicker {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose language' }));
  await screen.findByPlaceholderText('Search a country or language');
}
const option = (name: RegExp) => screen.getAllByRole('option').find((o) => name.test(o.textContent ?? ''))!;

describe('LanguagePicker', () => {
  it('shows the globe until a language is chosen, then its short form', async () => {
    await openPicker({ profileLocation: 'Addis Ababa, Ethiopia' });
    expect(screen.getByText('Your area · Ethiopia')).toBeInTheDocument();
    fireEvent.click(option(/^ETAM \(አማ\) አማርኛ/));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Language: አማርኛ' })).toHaveTextContent('አማ'));
    // The app switches once the Amharic words have loaded.
    await waitFor(() => expect(i18n.language).toBe('am'));
    expect(JSON.parse(localStorage.getItem('nb_language_pref')!)).toMatchObject({ lang: 'am', country: 'ET', short: 'አማ' });
    expect(toastFn).not.toHaveBeenCalled();
  });

  it('chooses by country: list of countries, then that country\'s languages', async () => {
    await openPicker();
    fireEvent.click(screen.getByRole('radio', { name: 'By country' }));
    fireEvent.change(screen.getByPlaceholderText('Search a country or language'), { target: { value: 'ethiop' } });
    fireEvent.click(option(/^ETEthiopia/));
    expect(option(/^ETOM \(OM\) Oromoo/)).toBeInTheDocument();
    fireEvent.click(option(/^ETOM \(OM\) Oromoo/));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Language: Oromoo' })).toHaveTextContent('OM'));
    // Oromo is not translated yet: the app stays in English and says so.
    expect(i18n.language).toBe('en');
    expect(toastFn).toHaveBeenCalledWith(expect.stringMatching(/Oromoo isn't translated yet/));
  });

  it('finds a language by its English name in search', async () => {
    await openPicker();
    fireEvent.change(screen.getByPlaceholderText('Search a country or language'), { target: { value: 'tigrinya' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(expect.arrayContaining([expect.stringMatching(/TI \(ትግ\) ትግርኛ/)]));
  });

  it('never asks for location until the visitor accepts, and keeps only the country', async () => {
    const getCurrentPosition = setGeo({ permission: 'prompt', position: { latitude: -1.29, longitude: 36.82 } });
    await openPicker();
    await screen.findByRole('button', { name: 'Use my location' });
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use my location' })); });
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    await screen.findByText('Your area · Kenya');
    expect(localStorage.getItem('nb_lang_country')).toBe('KE');
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/36\.82|-1\.29/);
  });

  it('"Not now" hides the prompt for good', async () => {
    setGeo({ permission: 'prompt' });
    await openPicker();
    await screen.findByRole('button', { name: 'Not now' });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Suggest languages near you?')).toBeNull();
    expect(localStorage.getItem('nb_lang_location_asked')).toBe('no');
  });

  it('switches English ⇄ አማርኛ in one tap', async () => {
    await openPicker();
    fireEvent.click(screen.getByRole('button', { name: 'አማርኛ' }));
    await waitFor(() => expect(i18n.language).toBe('am'));
  });

  it('finds the country by itself when location is already allowed: no second question', async () => {
    coder.iso1A2Code.mockReturnValueOnce('ET');
    const getCurrentPosition = setGeo({ permission: 'granted', position: { latitude: 9.0192, longitude: 38.7525 } });
    await openPicker();
    await screen.findByText('Your area · Ethiopia');
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Suggest languages near you?')).toBeNull();
    expect(localStorage.getItem('nb_lang_country')).toBe('ET');
  });

  it("uses the network's country, never the browser's en-US, when the device can't locate", async () => {
    // The owner's case: location allowed, but the Mac couldn't give a position; browser language en-US.
    net.country = 'ET';
    setGeo({ permission: 'granted', errorCode: 2 });
    await openPicker();
    await screen.findByText('Your area · Ethiopia');
    expect(screen.queryByText(/United States/)).toBeNull();
    expect(screen.getByText(/couldn't share its location/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('does not ask or locate when location is blocked for the site', async () => {
    net.country = 'KE';
    const getCurrentPosition = setGeo({ permission: 'denied' });
    await openPicker();
    await screen.findByText('Your area · Kenya');
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(screen.queryByText('Suggest languages near you?')).toBeNull();
  });

  it('shows no "Your area" rather than guessing from the browser language', async () => {
    await openPicker();
    expect(screen.queryByText(/^Your area/)).toBeNull();
    expect(screen.getByText('Spoken in many countries')).toBeInTheDocument();
  });
});
