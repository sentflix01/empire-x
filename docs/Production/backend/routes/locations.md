# backend/routes/locations

<!-- AUTO-STUB  2026-08-29 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 127 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


`POST /update` stores the owner's live GPS position on one of their businesses and broadcasts it. Body `business_id` names the business (audit NB-531): it must be the caller's (`404 BUSINESS_NOT_FOUND` otherwise), and that business's own plan must include live location (Enterprise). An owner of several businesses who sends no `business_id` gets `400 BUSINESS_ID_REQUIRED`. `GET /:businessId` returns the latest position under the visibility rules in `lib/locationPrivacy.ts`.

### Endpoints (2)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/locations/update` | auth | 38 |
| `GET` | `/api/locations/:businessId` | optional | 114 |

## 4. What does it touch?

**Source:** `backend/routes/locations.ts`
