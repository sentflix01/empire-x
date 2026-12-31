# backend/routes/maps.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Map data: nearby products, businesses, and friends who share their location with the viewer (`lib/locationSharing.ts`), within radius via Haversine SQL (no PostGIS), marker clustering payloads, profile peek info. Task listings are deferred and are not returned by these endpoints. A product without its own coordinates is placed at its business's pin (rounded to about 1 km like every product pin); see docs/backend/API.md. The full-screen map asks `/nearby/offers` which businesses are nearby or offer what was searched (`lib/nearbyOffers.ts`).

## 3. What does it do?


### Endpoints (3)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/maps/nearby/product-search` | optional | 65 |
| `GET` | `/api/maps/nearby/offers` | optional | 151 |
| `GET` | `/api/maps/nearby` | optional | 166 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
