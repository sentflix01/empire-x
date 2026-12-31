/**
 * Map pins used to answer only a mouse: hover for a preview, double-click to
 * open, and the hint said so on phones too (PG-14). Real Leaflet, real DOM events.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import L from 'leaflet';
import { mapPinEvents } from '@/lib/mapPinEvents';

const pin = { open: vi.fn(), preview: vi.fn(), hidePreview: vi.fn() };
let map: L.Map; let icon: HTMLElement;
const touch = (on: boolean) => Object.defineProperty(window, 'matchMedia', { configurable: true, value: (q: string) => ({ matches: on && q === '(hover: none)' }) });

beforeEach(() => {
  vi.clearAllMocks();
  touch(false);
  const box = document.body.appendChild(document.createElement('div'));
  map = L.map(box, { center: [9, 38], zoom: 12, zoomAnimation: false });
  icon = L.marker([9, 38], { icon: L.divIcon({ html: 'Selam' }) }).on(mapPinEvents(pin) as L.LeafletEventHandlerFnMap).addTo(map).getElement()!;
});
afterEach(() => { map.remove(); document.body.innerHTML = ''; });

const fire = (event: Event) => icon.dispatchEvent(event);

describe('mapPinEvents', () => {
  it('opens on one tap or click', () => {
    fire(new MouseEvent('click', { bubbles: true }));
    expect(pin.open).toHaveBeenCalledTimes(1);
    expect(pin.hidePreview).toHaveBeenCalled();
  });

  it('opens with Enter or Space on the focused pin, and with no other key', () => {
    expect(icon.tabIndex).toBe(0);
    for (const key of ['a', 'Enter', ' ']) fire(new KeyboardEvent('keypress', { key, bubbles: true }));
    expect(pin.open).toHaveBeenCalledTimes(2);
  });

  it('previews under a mouse, never on a touch screen', () => {
    fire(new MouseEvent('mouseover', { bubbles: true }));
    expect(pin.preview).toHaveBeenCalledTimes(1);
    touch(true);
    fire(new MouseEvent('mouseover', { bubbles: true }));
    expect(pin.preview).toHaveBeenCalledTimes(1);
  });
});
