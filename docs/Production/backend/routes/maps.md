# backend/routes/maps.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Map data: nearby products, businesses, and people within radius via Haversine SQL (no PostGIS), marker clustering payloads, profile peek info. Task listings are deferred and are not returned by these endpoints. A product without its own coordinates is placed at its business's pin (rounded to about 1 km like every product pin); see docs/backend/API.md.

## 3. What does it do?


### Endpoints (2)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/maps/nearby/product-search` | optional | 39 |
| `GET` | `/api/maps/nearby` | optional | 119 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Since 2026-12-21 (audit NB-513)

Every distance query first filters on a latitude/longitude box (`boundingBox`, `boundingBoxSql` in
`lib/locationPrivacy.ts`), so Postgres can use `idx_products_geo`, `idx_businesses_geo` and the profile location
index instead of computing the distance for every row. Results are unchanged: the box is the radius plus the
snapping pad, and the exact distance check still runs.
