/**
 * The page updates while the mouse is over a pin (the preview opens). The pin
 * must stay the same element: it was replaced each time and lost clicks.
 */
import { it, expect, vi } from 'vitest';
import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import L from 'leaflet';
import { MapContainer, Marker } from 'react-leaflet';
import ProfilePin from '@/components/map/ProfilePin';

const makeIcon = (label: string) => L.divIcon({ html: label });

it('keeps the same pin when the page updates, and opens the newest profile', () => {
  const open = vi.fn();
  const page = (n: number, label = 'Selam') => (
    <MapContainer center={[9, 38]} zoom={12}>
      <ProfilePin Marker={Marker} makeIcon={makeIcon} lat={9} lon={38} label={label} color="blue"
        open={() => open(n)} preview={() => {}} hidePreview={() => {}} />
    </MapContainer>
  );
  const { container, rerender } = render(page(1));
  const pin = () => container.querySelector<HTMLElement>('.leaflet-marker-icon')!;
  const [first, content] = [pin(), pin().firstChild];
  rerender(page(2));
  expect(pin()).toBe(first);
  expect(pin().firstChild).toBe(content);
  fireEvent.click(pin());
  expect(open).toHaveBeenCalledWith(2);
  rerender(page(3, 'Abeba'));
  expect(pin().textContent).toBe('Abeba');
});
