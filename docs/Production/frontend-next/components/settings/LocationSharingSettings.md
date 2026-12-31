# frontend-next/components/settings/LocationSharingSettings.tsx

Last reviewed: 2026-12-31

"My location" in Privacy & Security: Private, Friends only or Selected friends only, with who can see you now.

- The browser's position comes first. If it is refused, nothing changes.
- "Selected friends only" shares nothing until friends are picked and saved.
- After a failed save it shows what the server has.

**Tests:** `test/map/locationSharing.test.tsx`.

**Languages (31 Dec 2026):** the text comes from `locationSharing` (times such as "5 minutes ago" stay in English, as in the whole app) in `locales/en.json`
and is in Amharic. Test: `test/account/accountLanguage.test.tsx`.
