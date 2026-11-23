/* global process, console */
// Copies the map stylesheets and images from the installed packages into
// public/vendor/leaflet (QA F-068: no unpkg.com at runtime). Run after
// upgrading leaflet or leaflet.markercluster: npm run vendor:leaflet
// test/vendorLeaflet.test.ts fails while the copies are out of date.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const VENDOR_FILES = [
  ['node_modules/leaflet/dist/leaflet.css', 'leaflet.css'],
  ['node_modules/leaflet/LICENSE', 'LICENSE-leaflet'],
  ['node_modules/leaflet.markercluster/dist/MarkerCluster.css', 'MarkerCluster.css'],
  ['node_modules/leaflet.markercluster/dist/MarkerCluster.Default.css', 'MarkerCluster.Default.css'],
  ['node_modules/leaflet.markercluster/MIT-LICENCE.txt', 'LICENSE-markercluster'],
  ...readdirSync('node_modules/leaflet/dist/images').map((f) => [`node_modules/leaflet/dist/images/${f}`, `images/${f}`]),
];

if (process.argv[1]?.endsWith('vendor-leaflet.mjs')) {
  mkdirSync('public/vendor/leaflet/images', { recursive: true });
  for (const [from, to] of VENDOR_FILES) copyFileSync(from, join('public/vendor/leaflet', to));
  console.log(`vendor:leaflet: copied ${VENDOR_FILES.length} files to public/vendor/leaflet`);
}
