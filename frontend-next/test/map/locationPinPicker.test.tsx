/** "Use my location" on the business form: only a real place becomes the pin. */
import { afterEach, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/lib/i18n';
import LocationPinPicker from '@/components/map/LocationPinPicker';

vi.mock('@/components/map/leafletLoader', () => ({ loadLeaflet: () => new Promise(() => undefined) }));
const locate = (fn: (ok: PositionCallback, no: PositionErrorCallback) => void) => vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition: fn } }));
afterEach(() => vi.unstubAllGlobals());

it('sets the pin where the owner is', async () => {
  locate((ok) => ok({ coords: { latitude: 9.03, longitude: 38.74 } } as GeolocationPosition));
  const onChange = vi.fn();
  render(<LocationPinPicker value={null} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith({ lat: 9.03, lng: 38.74 }));
});

it('sets no pin when the browser gives no place, and says so', async () => {
  locate((_, no) => no({ code: 1 } as GeolocationPositionError));
  const onChange = vi.fn();
  render(<LocationPinPicker value={null} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
  expect(await screen.findByText(/We could not get your location/)).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});
