# frontend-next/views/ShowroomView.tsx

## 1. What is this?

**Screen component (view layer).** Public storefront renderer: composes SectionRenderer sections bound to platform data or external APIs (Patent 4 render surface).

Size: roughly 298 lines of source.

## 2. Why does it exist?

Public storefront renderer: composes SectionRenderer sections bound to platform data or external APIs (Patent 4 render surface).

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`
- `/api/client`
- `/api/messages/inquiry`
- `/api/notifications`
- `/api/showrooms/slug/${slugParam}`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/ShowroomView`

## "Get a quote" dialog (2026-12-18, audit NB-298)

`GetQuoteModal` (exported for its test) is a modal dialog: `role="dialog"`,
labelled by its heading and described by the service and business name, focus
handled by `useDialogFocus`, Escape closes. Every field has a tied label; name,
phone (`type="tel"`, Ethiopian example) and email carry autocomplete hints. A
guest's sign-in link returns to the site (`/login?return=<path>`). Test:
`frontend-next/test/a11y/getQuoteModal.test.tsx`.
