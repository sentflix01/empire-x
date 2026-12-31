# backend/routes/businessDetails.ts

> Last reviewed: 2026-12-31

## 1. What is this?

**Express API route module**, mounted at `/api/businesses/:businessId/details`.

## 2. Why does it exist?

To keep a business's contact links, legal details and return policy apart from the `businesses` row, which many routes return whole.

## 3. What does it do?

- `GET`: what customers may see; the owner and admins get everything, or the customers' view with `?view=public`.
- `PUT` (owner or admin): checks and saves the fields sent. The audit log holds the names of the changed fields, never the values.
- A WhatsApp number typed the Ethiopian way (`0911…`, `911…`, `251911…`) is saved as `+251911…`; other countries need their code.

## 4. What does it touch?

**Table:** `business_details`. **Rules and redaction:** `backend/lib/businessDetails.ts`. **Contract:** `docs/backend/API.md`.
**Tests:** `backend/test/db/businessDetails.db.test.js`, `backend/__tests__/businessDetails.test.ts`.
