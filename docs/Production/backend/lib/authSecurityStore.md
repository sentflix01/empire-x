# backend/lib/authSecurityStore

<!-- AUTO-STUB  2026-10-16 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 98 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Since audit NB-079 (Dec 2026): `useTokenIdOnce(jti, exp)` marks a refresh token used in one statement and returns null on first use, else the time of the first use (0 when logout revoked it), so two requests cannot both rotate one token. `revokeSessionFamily(fam, ttl)` revokes every token of one sign-in, and `isTokenRevoked` checks that family key alongside the token id and the user's revoke-all time.

Extracted facts (auto):
- Lines: ~98

## 4. What does it touch?

**Source:** `backend/lib/authSecurityStore.ts`
