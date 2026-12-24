/**
 * The pictures a "Good to know" fact can have (builderSections.ts, good_to_know).
 * Stored as these short codes; names are in locales under builder.form.option.
 */
export const GOOD_TO_KNOW_KINDS = [
  "parking", "wifi", "access", "languages", "family", "pets", "payment", "toilet", "cooling", "prayer", "smoking", "food",
] as const;
export type GoodToKnowKind = (typeof GOOD_TO_KNOW_KINDS)[number];
