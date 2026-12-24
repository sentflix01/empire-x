# frontend-next/views/PrivacyAndSecurity.tsx

## 1. What is this?

**Screen component (view layer).** Privacy controls surface: data download request, blocklist management, security status.

Size: roughly 301 lines of source.

## 2. Why does it exist?

Privacy controls surface: data download request, blocklist management, security status.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

## 4. What does it touch?

**API endpoints:**
- `/api/client`
- `/api/messages/presence/settings`
- `/api/auth/me`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/PrivacyAndSecurity`

**Since 2026-12-20 (audit NB-329):** the Two-Factor Authentication row shows the real status from `GET /api/auth/mfa/status` ("On" or "Off") and links to `/account`, where it is set up; it is hidden when the server does not offer it to the account. The "coming soon" switch is gone. Test: `frontend-next/test/batch11/twoFactorRow.test.tsx`.
