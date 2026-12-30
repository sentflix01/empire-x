import type { LeafletKeyboardEvent, LeafletMouseEvent } from 'leaflet';

/**
 * What a map pin does, the same on every map: one tap or click opens it, and
 * so does Enter or Space when it has the keyboard focus. A mouse also gets a
 * preview while it is over the pin.
 *
 * On a touch screen the preview is skipped: the browser sends a pretend
 * "mouseover" before the tap, and iPhone's browser may then drop the tap.
 */
export function mapPinEvents(pin: { open: () => void; preview: (e: LeafletMouseEvent) => void; hidePreview: () => void }) {
  const open = () => { pin.hidePreview(); pin.open(); };
  return {
    mouseover: (e: LeafletMouseEvent) => { if (!window.matchMedia?.('(hover: none)').matches) pin.preview(e); },
    mouseout: () => pin.hidePreview(),
    click: open,
    // Leaflet 1.9 makes pins focusable but opens nothing on a key press by itself.
    keypress: (e: LeafletKeyboardEvent) => {
      const { key } = e.originalEvent;
      if (key !== 'Enter' && key !== ' ') return;
      e.originalEvent.preventDefault();
      open();
    },
  };
}
