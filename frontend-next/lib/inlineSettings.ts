/**
 * Settings on Studio's Live preview (flag studio_inline_settings, DECISIONS
 * 2026-12-20, Step 9): the section fields that are not words, photos or
 * lists, so they have nothing to click on the page. Switches ("Add a Call now
 * button", "Show how many are left"), dates ("Last day") and opening hours
 * open from a Settings button in the section's toolbar instead of the form.
 * Part 2: each list item's own settings ("Sold by", "Availability", its date,
 * the switches, a dish's labels) from a Settings button in the item's toolbar.
 * Part 3: the catalogue product it sells.
 */
import { baseKey, copyKey, copyNumber } from '@/lib/sectionCopies';
import { getSectionType, type BuilderField, type RepeaterItemField } from '@/lib/builderSections';
import { fieldRule } from '@/lib/builderFieldRules';

/** Field types that are settings: changed in a panel, not by clicking the page. */
export const SETTING_TYPES = ['toggle', 'date', 'hours'] as const;

/** A section's settings, in the form's order. */
export function settingsFields(fields: readonly BuilderField[] | undefined): BuilderField[] {
  return (fields ?? []).filter((f) => (SETTING_TYPES as readonly string[]).includes(f.type));
}

/**
 * Item field types that are settings: choices, dates, switches, labels, and
 * (part 3) the catalogue product the item sells ("Sell as product", "Sell a
 * ticket", "Collect application fee"), picked with the form's ProductPicker.
 */
export const ITEM_SETTING_TYPES = ['product', 'file', 'select', 'date', 'toggle', 'tags'] as const;

/**
 * An item's settings, in the form's order. A field in a group the form hides
 * (`groupOn[group]` false: "sell" with farm units off, "lot" with export lots
 * off) is left out here too.
 */
export function itemSettingsFields(itemFields: readonly RepeaterItemField[] | undefined, groupOn: Record<string, boolean> = {}): RepeaterItemField[] {
  return (itemFields ?? []).filter((f) => (ITEM_SETTING_TYPES as readonly string[]).includes(f.type)
    && (!f.group || groupOn[f.group] !== false));
}

/**
 * Words the page never shows on its own (Step 10 part 2, flag
 * studio_page_words, DECISIONS 2026-12-21): by section, the section's fields;
 * by list, each item's fields. They are used elsewhere (a booking or order
 * sheet, a dropdown, a lightbox, the feed) and are changed in the Settings
 * panel instead of the form. Shown elsewhere only in some cases (a farm item's
 * lot details with export lots on): then the page's own words win. Kept true by
 * the guard test in test/showroom/pageWordsGuard.test.tsx.
 */
export const OFF_PAGE_WORDS: Readonly<Record<string, readonly string[]>> = {
  rooms: ['checkInTime', 'checkOutTime', 'stayPolicy'],
  tours: ['tourPolicy'],
  rentals: ['rentalPolicy'],
  quote_request: ['quoteServices'],
  school_application: ['programs', 'terms'],
  feed_ticker: ['tickerType'],
  // Shown only after the day has passed.
  countdown: ['countDone'],
  // The card shows these as stamps and in a sentence.
  loyalty_card: ['loyCount', 'loyMin'],
  // The numbers behind the calculator.
  payment_plan: ['ppPrice', 'ppDeposit', 'ppMonths', 'ppExtra'],
  // Drawn only once gift cards are on sale (Edit Business); until then the section shows a note.
  gift_cards: ['giftTitle', 'giftDesc'],
};

/** OFF_PAGE_WORDS for a key of Studio's, also for a copied section. */
export const offPageWords = (sectionKey: string): readonly string[] =>
  (OFF_PAGE_WORDS[baseKey(sectionKey)] ?? []).map((f) => copyKey(f, copyNumber(sectionKey)));

/** By list field: each item's words the page never shows on its own (see OFF_PAGE_WORDS). */
export const OFF_PAGE_ITEM_WORDS: Readonly<Record<string, readonly string[]>> = {
  items: ['optionsLabel', 'options', 'options2Label', 'options2', 'boxCoverage', 'minOrder', 'origin', 'process', 'grade', 'altitude', 'harvest', 'bags', 'score'],
  galleryImages: ['caption'],
  branches: ['phone'],
  memPlans: ['months'],
};

const filled = (v: unknown) => typeof v === 'string' && v.trim() !== '';
const isText = (type: string) => type === 'text' || type === 'textarea';

/**
 * A section's words for its Settings panel (Step 10 part 2), in the form's
 * order: plain words (not phone, email or links, which have their own box on
 * the page) that the page never shows, or that have words in them and are not
 * on the page now. `onPage(key)` says whether the page shows a field's words.
 */
export function pageWordFields(sectionKey: string, data: Record<string, unknown> | undefined, onPage: (key: string) => boolean): string[] {
  const sec = getSectionType(sectionKey);
  const off = offPageWords(sectionKey);
  return (sec?.fields ?? []).filter((f) => isText(f.type) && fieldRule(f.key, f.label).kind === 'text'
    && (off.includes(f.key) || filled(data?.[f.key])) && !onPage(f.key)).map((f) => f.key);
}

/**
 * An item's words for its Settings panel (Step 10 part 2), in the form's
 * order: the words the page never shows for this list, or words of the item
 * not on the page now; any kind (an item's phone has no box of its own on the
 * page). Groups the form hides stay hidden. `onPage` takes "list.index.field".
 * Part 3: the price for each choice ("choicePrices", the form's own boxes, one
 * per value of the first choice list) is here too; the page never shows it.
 */
export function itemPageWordFields(listKey: string, itemFields: readonly RepeaterItemField[] | undefined, item: unknown, index: number,
  onPage: (key: string) => boolean, groupOn: Record<string, boolean> = {}): RepeaterItemField[] {
  const off = OFF_PAGE_ITEM_WORDS[baseKey(listKey)] ?? [];
  const values = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
  return (itemFields ?? []).filter((x) => (!x.group || groupOn[x.group] !== false)
    && (x.type === 'choicePrices' || (isText(x.type) && (off.includes(x.key) || filled(values[x.key])) && !onPage(`${listKey}.${index}.${x.key}`))));
}
