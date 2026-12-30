# frontend-next/components/map/ProfilePin.tsx

Last reviewed: 2026-12-30

A pin that opens a profile, used by Nearby (`views/NearbyMap.tsx`) and the home map (`HomeMapTab.tsx`).

- One tap or click opens the profile, and so does Enter or Space on a focused pin. A mouse also gets a preview while it
  is over the pin; a touch screen does not, because the preview can make iPhone's browser drop the tap
  (`lib/mapPinEvents.ts`).
- The icon and the position stay the same objects until the place, name or colour changes. New objects made Leaflet
  replace the pin on every page update: hundreds of times a second under the mouse, and clicks were lost.
- Tests: `test/map/ProfilePin.test.tsx` and `test/map/mapPinEvents.test.ts`, with the real Leaflet.
