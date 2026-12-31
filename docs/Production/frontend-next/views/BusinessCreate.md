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

- After an edit it says the business was saved and opens that business in My business, or on the profile when
  Edit was tapped there (`from=profile`, 31 Dec 2026); after creating one it opens that business on the profile.
- With `from=profile` it holds profile details only: no template, pickup address, payments, delivery, bookings, gifts or deletion, and it sends no template
  or sections. It adds hours, contact links, legal details and the return policy (`components/business/BusinessDetailsFields.tsx`,
  `lib/businessDetails.ts`). The full form links to it. Test: `test/business/profileEdit.test.tsx`.
- An address with a section, such as `#payment-accounts` or `#business-map` (from the reminder on My business), opens at that section (`lib/useHashScroll.ts`, 28 Dec 2026).
  Test: `test/profile/profileBusinessPaths.test.tsx`.

- "Use my location" sets a pin only when the browser gives a place. Until 31 Dec 2026 a refusal put the pin in central
  Addis Ababa. Test: `test/map/locationPinPicker.test.tsx`.
- Leaving with unsaved details asks first (`lib/useUnsavedWarning.ts`): links in the app, its own Back button, closing or
  reloading the tab. Not the browser's Back button, and not the sections with their own save button.
- Saving without choosing another template never adds sample sections. Someone else's business does not open.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`
- `/api/businesses/:id/details`

**Integrations:** AuthContext (useAuth), zustand stores

**Source file:** `frontend-next/views/BusinessCreate`
