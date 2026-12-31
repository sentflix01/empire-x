# frontend-next/components/map/SharedPlaceUpdater.tsx

Last reviewed: 2026-12-31

Keeps a shared location current while the app is open and in front: at most every 10 minutes, only on the device where
sharing was turned on (`lib/locationSharing.ts`, localStorage). It never opens the browser's location question. In
`AppLayout` for signed-in people. **Tests:** `test/map/locationSharing.test.tsx`.
