# frontend-next/components/profile/PublicBusinessView

> Last reviewed: 2026-12-21

## 1. What is this?

**Profile component.** What a guest, or a search engine, sees of a business on `/profile/:ownerId` (audit NB-323).

## 2. Why does it exist?

These pages are in the sitemap as public business pages, but guests and crawlers got only "Sign in to view profiles";
the profile layout's `noindex` also applied to them, because Next merges metadata shallowly.

## 3. What does it do?

The page's server component loads the public business with `loadPublicBusinessProfile` (`lib/sharePreview.ts`, the
same cached request as the page metadata, from `GET /api/share-preview/business/:ownerId`) and passes it to
`views/Profile.tsx`. With no signed-in user, the view shows the business:
- name, kind, rating, description, cover and logo;
- the address and phone only if the owner made them public (the server applies that choice);
- "Visit website" when the business has a published, unexpired site;
- a sign-in prompt for messaging, posts and ordering.

Signed-in people get the full profile as before. Personal profiles (no public business) keep the sign-in prompt and
`noindex`. `profileMetadata` now says `index: true` for a public business page.

## 4. What does it touch?

No API calls of its own. Tests: `frontend-next/test/profile/publicBusinessView.test.tsx`,
`test/seoStructuredData.test.ts`, `backend/test/integration/sharePreview.test.js`.
