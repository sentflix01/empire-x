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

- **Personal** holds the person only: photo, headline, posts, about. The connections count opens Friends for the owner.
- **Business** is the shop as customers see it. The owner gets one button, **Edit**, which opens the form of the
  selected business (Edit website for a website without a business record); on Personal, **Edit** opens the person's own
  details (31 Dec 2026). Running the business is in My business.
- Above the website, `components/profile/BusinessDetailsCard.tsx` shows contact links, hours, legal details and the return policy, once filled in.
  The badge beside the business name says "Owner verified".
- Nothing of My business is here: no website or plan notice, no View site, no pickup address (31 Dec 2026).
- The business's own name, description and pictures win over its website's; the website fills what is empty.
- Without an account, `/profile/<id>` shows a public business and never the personal view.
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
