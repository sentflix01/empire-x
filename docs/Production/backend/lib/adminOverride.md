# backend/lib/adminOverride

> **Last updated:** 2026-12-30

## 1. What is this?

**Shared backend library.** Writes an audit entry when an admin uses admin powers on someone else's data (audit NB-505).

## 2. Why does it exist?

Without it nobody could tell an owner's change from an admin's.

## 3. What does it do?

- `recordAdminOverride(req, owners)`: writes `admin.override` to `audit_logs` with the route, method and owners. It writes nothing when the caller is one of the owners, never throws and never delays the answer.
- It runs after the permission check, so a change refused later (for example by validation) is logged too.
- Reading is not logged, except ID photos, a website health check and an order's delivery details.

## 4. What does it touch?

Source: `backend/lib/adminOverride.ts`. Table `audit_logs` through `lib/auditLogger.ts`.
