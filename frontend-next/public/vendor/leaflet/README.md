# Vendored Leaflet assets

Served from our own origin instead of unpkg.com (QA F-068): no third-party
request on map pages, and the CSP no longer has to allow unpkg.

| Files | Copied from | Version | Licence |
|---|---|---|---|
| `leaflet.css`, `images/*.png` | `node_modules/leaflet/dist` | 1.9.4 | BSD-2-Clause (`LICENSE-leaflet`) |
| `MarkerCluster.css`, `MarkerCluster.Default.css` | `node_modules/leaflet.markercluster/dist` | 1.5.3 | MIT (`LICENSE-markercluster`) |

After upgrading either package, run `npm run vendor:leaflet`.
`test/vendorLeaflet.test.ts` fails while the copies differ from the installed packages.
