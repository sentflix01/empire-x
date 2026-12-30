# frontend-next/views/BusinessAnalytics.tsx

## 1. What is this?

**Screen component (view layer).** Seller analytics dashboard: orders/revenue/views charts over business data.

Size: roughly 477 lines of source.

## 2. Why does it exist?

Seller analytics dashboard: orders/revenue/views charts over business data.

On phones the header wraps: the title and its line keep the full width and the
Export CSV and Google Sheets buttons go below it (22 Dec 2026; before, the
title was squeezed into a narrow column and the page was 27 px wider than a
360 px screen, found while recording the Selling tools clip).

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

- The link at the top goes back to the same business in My business (28 Dec 2026).

## 4. What does it touch?

**API endpoints:**
- `/api/entities`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/BusinessAnalytics`
