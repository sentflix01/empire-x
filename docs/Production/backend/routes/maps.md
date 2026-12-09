# backend/routes/maps.ts

## 1. What is this?

**Express API route module.** Hand-written note, frozen on 2026-12-09; the code and the API reference win.

## 2. Why does it exist?

Map data: nearby products, businesses, and people within radius via Haversine SQL (no PostGIS), marker clustering payloads, profile peek info. Task listings are deferred and are not returned by these endpoints.

## 3. What does it do?

Endpoints, auth and request shapes: see the generated [API reference](../../../backend/API_REFERENCE.md), section `maps` (CI keeps it current; this note no longer copies the table).

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
