/**
 * Ready-made pages fit the level they are named after (owner, 23 Dec 2026):
 * the Starter sample publishes on Free and the Premium sample on Premium. A
 * type's own list (lib/*StarterContent.ts) says what suits it best; a section
 * above the level is replaced here with one that does a similar job, and is
 * returned in `higher` so the page can say what a higher plan adds.
 */
import { getSectionType } from '@/lib/builderSections';

/** What the page shows instead, first choice first. */
const INSTEAD: Record<string, string[]> = {
  catering: ['quote_request'],
  event_request: ['quote_request'],
  vehicles_for_sale: ['quote_request'],
  properties: ['items', 'quote_request'],
  classes: ['event_schedule'],
  rooms: ['services', 'quote_request'],
  tours: ['services', 'quote_request'],
  rentals: ['services', 'quote_request'],
};
const RANK = { freemium: 0, premium: 1, pro: 2 } as const;
const rankOf = (section: string) => RANK[getSectionType(section)?.tier ?? 'freemium'];
const hasContent = (section: string, formData: Record<string, unknown>) => !['items', 'event_schedule'].includes(section)
  || getSectionType(section)!.fields.some(({ key }) => Array.isArray(formData[key]) && (formData[key] as unknown[]).length > 0);
/** A quote form that is only there as a replacement has no sample text of its own. */
const QUOTE_TEXT = { quoteTitle: 'Ask for a price', quoteDesc: 'Tell us what you need and when. We answer with a price.' };

export function fitSample(level: 'freemium' | 'premium', wanted: readonly string[], formData: Record<string, unknown>): { sections: string[]; higher: string[]; formData: Record<string, unknown> } {
  const higher = wanted.filter((s) => rankOf(s) > RANK[level]);
  const sections: string[] = [];
  for (const section of wanted) {
    const pick = !higher.includes(section) ? section
      : [...(INSTEAD[section] ?? []), 'about', 'faq'].find((s) => !wanted.includes(s) && !sections.includes(s) && rankOf(s) <= RANK[level] && hasContent(s, formData));
    if (pick) sections.push(pick);
  }
  const addsQuote = sections.includes('quote_request') && !wanted.includes('quote_request') && !formData.quoteTitle;
  return { sections, higher, formData: addsQuote ? { ...formData, ...QUOTE_TEXT } : formData };
}
