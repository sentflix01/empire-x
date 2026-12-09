# backend/routes/admin.ts

## 1. What is this?

**Express API route module.** Hand-written note, frozen on 2026-12-09; the code and the API reference win.

## 2. Why does it exist?

Platform administration: dashboard stats aggregation, user ban/unban + role changes (evicts auth cache), verification review approvals, revenue stats, content takedown tools. requireAdmin everywhere. Every state change writes `audit_logs` (`user.ban`, `user.unban`, `user.role_change`, `user.delete`, `verification.grant`/`revoke`, `post.remove`, `product.remove`, business deletion review). Removing a post or product hides it and keeps it (reason required). Deleting a user anonymizes the account like `DELETE /api/auth/me`, so the other party's orders stay. Report moderation is in `routes/moderation.ts`.

## 3. What does it do?

Endpoints, auth and request shapes: see the generated [API reference](../../../backend/API_REFERENCE.md), section `admin` (CI keeps it current; this note no longer copies the table).

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
