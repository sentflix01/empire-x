# frontend-next/views/ProfileEdit.tsx

## 1. What is this?

**Screen component (view layer).** Deep profile editor across personal/business tabs: identity fields, social links, template picker, verification request entry point.

Size: roughly 795 lines of source.

## 2. Why does it exist?

Deep profile editor across personal/business tabs: identity fields, social links, template picker, verification request entry point.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

- For someone with a business record it is about the person only, with a link to My business; `?tab=business` goes there.
- The **Business** tab stays for someone without a business record: the older form if they have the older details,
  otherwise how to start and the editor of a website that has no business (29 Dec 2026). Test: `test/profile/profileBusinessPaths.test.tsx`.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`

**Integrations:** AuthContext (useAuth), zustand stores

**Source file:** `frontend-next/views/ProfileEdit`
