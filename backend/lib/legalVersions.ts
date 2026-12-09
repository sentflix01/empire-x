/**
 * Versions of the legal texts a person accepts, and the minimum age.
 *
 * Decision 2026-12-09 "App batch" (project-brain/DECISIONS.md), part 1: the
 * minimum age is 18, checked on the server from a date of birth, and the
 * Terms checkbox is recorded with the version accepted.
 *
 * TERMS_VERSION is the date the Terms of Service last changed, as ISO
 * YYYY-MM-DD. It must equal POLICY_DATES.terms in
 * frontend-next/lib/legalIdentity.ts and TERMS_VERSION in
 * frontend-next/lib/legalVersions.ts (backend/__tests__/legalVersions.test.ts
 * keeps them in step). Change all three in the same change as the Terms text.
 */
export const TERMS_VERSION = '2026-12-09';

/** Youngest age, in whole years, that may hold an account. */
export const MIN_AGE = 18;
