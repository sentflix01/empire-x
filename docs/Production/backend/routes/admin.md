# backend/routes/admin.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Platform administration: dashboard stats aggregation, user ban/unban + role changes (evicts auth cache), verification review approvals, revenue stats, content takedown tools. requireAdmin everywhere. Every state change writes `audit_logs` (`user.ban`, `user.unban`, `user.role_change`, `user.delete`, `verification.grant`/`revoke`, `post.remove`, `product.remove`, business deletion review). Outside this file, admin actions are audited too (DECISIONS 2026-12-25): `verification.approve`/`reject` (`routes/verification.ts`), `review.hide`/`show` (`routes/businessReviews.ts`), `flag.set` (`routes/flags.ts`), and an admin deleting someone else's post, comment or chat message through the ordinary delete routes (`post.remove`, `comment.remove`, `message.remove`; a soft removal kept as evidence, reason from `body.reason` or "Removed by an admin") or a group they do not run (`conversation.delete`). The shared `auditActor(req)` is in `lib/auditLogger.ts`. Removing a post or product hides it and keeps it (reason required). Deleting a user anonymizes the account like `DELETE /api/auth/me`, so the other party's orders stay. Report moderation is in `routes/moderation.ts`.

## 3. What does it do?


### Endpoints (20)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/admin/stats` | admin | 37 |
| `GET` | `/api/admin/users` | admin | 65 |
| `PUT` | `/api/admin/users/:id/role` | admin | 98 |
| `DELETE` | `/api/admin/users/:id` | admin | 128 |
| `POST` | `/api/admin/users/:id/ban` | admin | 165 |
| `POST` | `/api/admin/users/:id/unban` | admin | 177 |
| `GET` | `/api/admin/verifications` | admin | 192 |
| `POST` | `/api/admin/verifications/:userId` | admin | 207 |
| `DELETE` | `/api/admin/verifications/:userId` | admin | 227 |
| `GET` | `/api/admin/business-deletions` | admin | 243 |
| `POST` | `/api/admin/business-deletions/:id/approve` | admin | 275 |
| `POST` | `/api/admin/business-deletions/:id/reject` | admin | 283 |
| `GET` | `/api/admin/posts` | admin | 294 |
| `DELETE` | `/api/admin/posts/:id` | admin | 329 |
| `GET` | `/api/admin/products` | admin | 339 |
| `DELETE` | `/api/admin/products/:id` | admin | 353 |
| `GET` | `/api/admin/orders` | admin | 356 |
| `PUT` | `/api/admin/users/:id/verify` | admin | 374 |
| `GET` | `/api/admin/stats/revenue` | admin | 383 |
| `GET` | `/api/admin/audit-logs` | admin | 403 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 2 (24 Dec 2026)

`POST /api/admin/users/:id/ban` refuses another admin (400 `TARGET_IS_ADMIN`; remove the role first), and the
own-account check ignores letter case. See `note/2026-12-24-qa-pass/README.md`, pass 2.
