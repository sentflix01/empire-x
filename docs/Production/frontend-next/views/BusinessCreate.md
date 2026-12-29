# frontend-next/views/BusinessCreate.tsx

## 1. What is this?

**Screen component (view layer).** Business onboarding form creating a business entity linked to the user.

Size: roughly 225 lines of source.

## 2. Why does it exist?

Business onboarding form creating a business entity linked to the user.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

- After an edit it says the business was saved and opens that business in My business; after creating one it opens that
  business on the profile.
- An address with a section, such as `#payment-accounts`, opens at that section (`lib/useHashScroll.ts`, 28 Dec 2026).
  Test: `test/profile/profileBusinessPaths.test.tsx`.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`

**Integrations:** AuthContext (useAuth), zustand stores

**Source file:** `frontend-next/views/BusinessCreate`
