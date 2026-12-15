/**
 * Mirror of backend/lib/legalVersions.ts (decision 2026-12-09 "App batch",
 * part 1). The API refuses a signup or age confirmation whose
 * accepted_terms_version is not TERMS_VERSION, so change both files, and
 * POLICY_DATES.terms in lib/legalIdentity.ts, together with the Terms text.
 * backend/__tests__/ageRequirement.test.ts checks they agree.
 */
export const TERMS_VERSION = '2026-12-09';

/** Youngest age, in whole years, that may hold an account. The API checks it. */
export const MIN_AGE = 18;
