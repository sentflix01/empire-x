# lib/featureFlags.ts - Runtime Feature Flags

## 1. What is this?

**Shared frontend library.** Single registry powering rollouts (docs/product/FEATURE_FLAGS.md).

## 2. Why does it exist?

Single registry powering rollouts (docs/product/FEATURE_FLAGS.md). Priority: env FF_<NAME> > Redis ff:<name> (live flips) > hardcoded DEFAULT_FLAGS (20 flags). Percentage rollouts hash userId deterministically. Exports isEnabled(flag,userId?), getAllFlags() (admin), setFlag() via Redis. Connects: checkout gates in orders/wallet, flags route, admin panel.

## 3. What does it do?

Single registry powering rollouts (docs/product/FEATURE_FLAGS.md). Priority: env FF_<NAME> > Redis ff:<name> (live flips) > hardcoded DEFAULT_FLAGS (20 flags). Percentage rollouts hash userId deterministically. Exports isEnabled(flag,userId?), getAllFlags() (admin), setFlag() via Redis. Connects: checkout gates in orders/wallet, flags route, admin panel.

## 4. What does it touch?

Inline references only — nothing external.

**Since 2026-12-20 (audit NB-310):** admin overrides are rows in `app_settings` (key `ff:<name>`, value `{enabled, rollout}`) with no expiry, not Redis keys that expired after one hour. All overrides are read in one query at most once a minute per instance (single-flight); a failed read keeps the last ones read. `setFlag()` refuses unknown names and works without Redis; `clearFlag()` removes an override; `getAllFlags()` reports `admin_override`; `resetFlagOverrideCache()` is a test hook. Tests: `backend/test/db/auditMediumBatch11.db.test.js`.
