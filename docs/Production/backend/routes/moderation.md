# backend/routes/moderation.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Trust-and-safety loop: anyone signed in reports content or a person; admins work the queue (most severe reasons first, with the target's preview, owner and link) and act on a report — remove the content (soft removal, kept as evidence), warn or ban its owner, or dismiss. Actions resolve the report and the other open reports on the same target, record who resolved it, write `audit_logs` and notify the owner and the reporters. Rules live in `backend/lib/moderation.ts`; flow in `docs/trust-safety/ABUSE_REPORTING.md` §0. This is the only report API (the admin duplicate was removed, audit NB-036/NB-060).

## 3. What does it do?


### Endpoints (4)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/moderation/report` | auth | 27 |
| `GET` | `/api/moderation/reports` | admin | 46 |
| `PUT` | `/api/moderation/reports/:id` | admin | 60 |
| `POST` | `/api/moderation/reports/:id/action` | admin | 73 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
