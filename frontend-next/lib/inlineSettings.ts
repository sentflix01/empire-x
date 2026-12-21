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
import type { BuilderField, RepeaterItemField } from '@/lib/builderSections';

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
export const ITEM_SETTING_TYPES = ['product', 'select', 'date', 'toggle', 'tags'] as const;

/**
 * An item's settings, in the form's order. A field in a group the form hides
 * (`groupOn[group]` false: "sell" with farm units off, "lot" with export lots
 * off) is left out here too.
 */
export function itemSettingsFields(itemFields: readonly RepeaterItemField[] | undefined, groupOn: Record<string, boolean> = {}): RepeaterItemField[] {
  return (itemFields ?? []).filter((f) => (ITEM_SETTING_TYPES as readonly string[]).includes(f.type)
    && (!f.group || groupOn[f.group] !== false));
}
