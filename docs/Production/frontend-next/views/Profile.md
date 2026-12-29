# frontend-next/views/Profile.tsx

## 1. What is this?

**Screen component (view layer).** Public/private profile view: cover/avatar, social links, tabs over posts/products/showrooms, follow button, verification badge display.

Size: roughly 352 lines of source.

## 2. Why does it exist?

Public/private profile view: cover/avatar, social links, tabs over posts/products/showrooms, follow button, verification badge display.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

- **Edit** changes what is on screen: the person (`/profile/edit`) on Personal, the selected business
  (`/business/edit?id=`, or the Studio for a website without a business record) on Business (28 Dec 2026).
- A `?business=` link to a hidden or deleted business says "The business in this link is not available right now."
  above the owner's other business. Test: `test/profile/profileBusinessPaths.test.tsx`.

## 4. What does it touch?

**API endpoints:**
- `/api/auth`
- `/api/entities`
- `/api/client`
- `/api/profiles/me/ticker`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/Profile`
