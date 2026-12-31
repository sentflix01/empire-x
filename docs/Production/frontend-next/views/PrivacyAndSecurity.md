# frontend-next/views/PrivacyAndSecurity.tsx

## 1. What is this?

**Screen component (view layer).** Privacy controls surface: data download request, blocklist management, security status.

Size: roughly 387 lines of source.

## 2. Why does it exist?

Privacy controls surface: data download request, blocklist management, security status.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

**Two-factor sign-in (24 Dec 2026):** the "Two-Factor Authentication" row
links to `/account`, where it is set up (`components/settings/TwoFactorSettings.tsx`).
It used to be a switch that said "coming soon" and only showed "2FA is coming
in the next update", although two-factor sign-in already worked. "Account
standing" links to `/account/standing` (appeals), and "Export My Data"
downloads `my-nodbusiness-data.json` from `GET /api/auth/me/export`. Test:
`test/feed/PostInteractions.test.tsx` ("Privacy page").

**Languages (31 Dec 2026):** all text comes from `privacyPage` in
`locales/en.json`; the delete window uses `accountDeletion`. Both are in
Amharic. Test: `test/privacy/privacyLanguage.test.tsx`.

**No analytics or marketing switches (31 Dec 2026):** "Usage Analytics" and
"Marketing Emails" saved nothing, so a note replaced them: no marketing emails,
no analytics or advertising cookies (`privacyPage.noTracking`). It must stay
true: change it together with the Privacy and Cookie Policies (DECISIONS 2026-12-31).

## 4. What does it touch?

**API endpoints:**
- `GET` and `PUT /api/social/privacy` (all saved settings, last seen and read receipts included)
- `GET /api/social/people` (followers, blocked, muted, restricted)
- `DELETE /api/social/{followers|block|mute|restrict}/:id`
- `GET /api/auth/me/export`
- In the delete window: `GET /api/auth/me/deletion-summary`, `DELETE /api/auth/me`

**Integrations:** react-i18next; AuthContext (`useAuth`) in the delete window

**Source file:** `frontend-next/views/PrivacyAndSecurity`
