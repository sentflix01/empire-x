/**
 * lib/leafletAssets.ts — Map stylesheets and pin images, served from our own
 * origin (QA F-068). They used to come from unpkg.com and from a third-party
 * GitHub repository (raw.githubusercontent.com), which the CSP and the image
 * allow-list had to trust. The files under public/vendor/leaflet are copies of
 * the installed packages (npm run vendor:leaflet; test/vendorLeaflet.test.ts
 * keeps them in step). Coloured pins are drawn here as SVG.
 */

import { HEX } from '@/lib/colorTokens';

export const LEAFLET_CSS = '/vendor/leaflet/leaflet.css';
export const MARKER_CLUSTER_CSS = ['/vendor/leaflet/MarkerCluster.css', '/vendor/leaflet/MarkerCluster.Default.css'] as const;

/** Leaflet's default marker, for L.Icon.Default.mergeOptions. */
export const DEFAULT_MARKER_ICON = {
  iconRetinaUrl: '/vendor/leaflet/images/marker-icon-2x.png',
  iconUrl: '/vendor/leaflet/images/marker-icon.png',
  shadowUrl: '/vendor/leaflet/images/marker-shadow.png',
} as const;

/** Adds a stylesheet link once (link tags, not CSS imports: see the map views). */
export function addStylesheet(href: string): void {
  if (typeof document === 'undefined' || document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

export type PinColor = 'gold' | 'red' | 'blue' | 'green';

/**
 * Pin fills: the same design tokens as each pin's label accent. "gold" marks
 * businesses and uses the business identity colour (violet, audit F-046).
 */
export const PIN_FILL: Record<PinColor, string> = {
  gold: HEX.brandSecondary,
  red: HEX.destructive,
  blue: HEX.primary,
  green: HEX.success,
};

/**
 * A 25×41 map pin (Leaflet's marker size and shape) as an SVG data URL, in
 * the given fill with a darker outline and a white centre. Allowed by the
 * CSP's img-src data:.
 */
export function pinIconUrl(color: PinColor): string {
  const fill = PIN_FILL[color];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">`
    + `<path d="M12.5 0C5.6 0 0 5.6 0 12.5 0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0z" fill="${fill}" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>`
    + `<circle cx="12.5" cy="12.5" r="4.5" fill="#fff"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
