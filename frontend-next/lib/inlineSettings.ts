/**
 * Settings on Studio's Live preview (flag studio_inline_settings, DECISIONS
 * 2026-12-20, Step 9): the section fields that are not words, photos or
 * lists, so they have nothing to click on the page. Switches ("Add a Call now
 * button", "Show how many are left"), dates ("Last day") and opening hours
 * open from a Settings button in the section's toolbar instead of the form.
 */
import type { BuilderField } from '@/lib/builderSections';

/** Field types that are settings: changed in a panel, not by clicking the page. */
export const SETTING_TYPES = ['toggle', 'date', 'hours'] as const;

/** A section's settings, in the form's order. */
export function settingsFields(fields: readonly BuilderField[] | undefined): BuilderField[] {
  return (fields ?? []).filter((f) => (SETTING_TYPES as readonly string[]).includes(f.type));
}
