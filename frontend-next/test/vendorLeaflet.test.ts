/**
 * QA F-068: map stylesheets and images are served from public/vendor/leaflet,
 * not unpkg.com or a third-party GitHub repository. The copies must match the
 * installed packages (npm run vendor:leaflet after an upgrade), and no source
 * file may point at those hosts again.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_MARKER_ICON, LEAFLET_CSS, MARKER_CLUSTER_CSS, PIN_FILL, pinIconUrl, type PinColor } from '@/lib/leafletAssets';

const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p));

describe('vendored Leaflet assets', () => {
  it('match the installed packages byte for byte', async () => {
    const { VENDOR_FILES } = await import('../scripts/vendor-leaflet.mjs') as { VENDOR_FILES: Array<[string, string]> };
    expect(VENDOR_FILES.length).toBeGreaterThanOrEqual(10);
    for (const [from, to] of VENDOR_FILES) {
      expect(read(join('public/vendor/leaflet', to)).equals(read(from)), `${to} differs from ${from}: run npm run vendor:leaflet`).toBe(true);
    }
  });

  it('exist for every path the maps load', () => {
    for (const p of [LEAFLET_CSS, ...MARKER_CLUSTER_CSS, ...Object.values(DEFAULT_MARKER_ICON)]) {
      expect(statSync(join(root, 'public', p)).isFile(), p).toBe(true);
    }
  });
});

describe('map sources', () => {
  const sourceFiles = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(join(dir, e.name)) : /\.(tsx?|mjs)$/.test(e.name) ? [join(dir, e.name)] : []);

  it('no longer load anything from unpkg.com or raw.githubusercontent.com', () => {
    const offenders = ['app', 'components', 'views', 'lib', 'hooks'].flatMap(sourceFiles)
      .filter((f) => /https:\/\/(unpkg\.com|raw\.githubusercontent\.com)/.test(read(f).toString()));
    expect(offenders).toEqual([]);
  });
});

describe('pinIconUrl', () => {
  it.each(Object.keys(PIN_FILL) as PinColor[])('draws a %s 25×41 pin as an SVG data URL', (color) => {
    const url = pinIconUrl(color);
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    const svg = decodeURIComponent(url.slice(url.indexOf(',') + 1));
    expect(svg).toContain('width="25" height="41"');
    expect(svg).toContain(`fill="${PIN_FILL[color]}"`);
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });
});
