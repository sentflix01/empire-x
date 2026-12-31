/**
 * Who operates Nodbusiness, as shown on legal pages, contact links and policy
 * footers. Change these in one place when the company is registered.
 *
 * Audit LEGAL-02 / LEGAL-03: the pages showed "City, Country" and addresses on
 * nodbusiness.app, a domain the project doesn't own, so no mail arrived.
 * The registration number stays "pending" until a real one exists: an
 * invented official number would itself be misleading.
 */
export const LEGAL_NAME = 'Nodbusiness';
export const LEGAL_ADDRESS = 'Addis Ababa, Ethiopia';
export const LEGAL_REGISTRATION = 'Business registration pending';
/** The one inbox the team reads, for privacy, legal, seller and support requests. */
export const CONTACT_EMAIL = 'nodbusinesses@gmail.com';
/** Date of the newest change to any published policy (shown on settings pages). */
export const POLICIES_UPDATED = '31 December 2026';

/**
 * When each published policy last changed. Show the one for the page the reader
 * is on, and update it in the same change as the text (decision 2026-12-09
 * "Legal texts and community guidelines aligned with the code").
 */
export const POLICY_DATES = {
  terms: '9 December 2026',
  privacy: '31 December 2026',
  cookies: '31 December 2026',
  seller: '22 December 2026',
  refunds: '9 December 2026',
  guidelines: '9 December 2026',
  accessibility: '7 November 2026',
} as const;

/**
 * Days a person has to appeal a moderation decision, in the app or on the
 * signed-out /appeal page (DECISIONS.md 2026-12-09 decision 3; enforced by
 * backend/lib/appeals.ts).
 */
export const APPEAL_WINDOW_DAYS = 180;
/** Days within which we aim to answer an appeal. A target, not a guarantee. */
export const APPEAL_REPLY_DAYS = 14;

export const mailto = (subject?: string) =>
  `mailto:${CONTACT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
