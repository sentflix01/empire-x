# Decide and plan the move to Amazon Cognito before launch

| Field | Value |
|---|---|
| ID | REC-11-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [11 Identity and auth](../../../real/11-identity-auth/README.md) |
| Evidence | [backend/routes/auth.ts](../../../../backend/routes/auth.ts); [backend/lib/totp.ts](../../../../backend/lib/totp.ts); [Research note 04 §1](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [Research note 00 row 11](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

The app runs its own bcrypt passwords, OTP, Google sign-in, refresh JWTs and TOTP. The blueprint moves login, MFA, recovery and passkeys to Cognito (Plus), keeping only token verification and authorization in the API.

## Why it matters

Migrating identity after a million users have signed up is much harder than before. A home-grown recovery stack carries high ASVS L2/L3 burden.

## Recommended action

1. Record the decision in DECISIONS.md; plan lazy migration of existing password hashes and verify Cognito's current support for it.
2. Make passkeys plus MFA mandatory for merchants and admins.
3. Keep authorization (roles, tiers, ownership checks) in the backend.
