/**
 * The background of one website section (design options, step 1; DECISIONS
 * 2026-12-25). Owners pick a named look, never a colour code, so words stay
 * readable in light and dark mode. "As designed" stores nothing.
 *
 * Stored on the section as `bg` and `bgPhoto`. Studio keeps all fields in one
 * flat map, so there they are `<section>.bg` and `<section>.bgPhoto`.
 * The level of a photo is enforced by backend/lib/builderSectionRequirements.js.
 */
export const SECTION_BACKGROUNDS = ['white', 'grey', 'blue', 'violet', 'green', 'sand', 'rose', 'photo'] as const;
export type SectionBackgroundKind = (typeof SECTION_BACKGROUNDS)[number];

/** Section attributes that are not fields of the section type. */
export const STYLE_KEYS = ['bg', 'bgPhoto'] as const;
export const styleKey = (section: string, key: (typeof STYLE_KEYS)[number]) => `${section}.${key}`;

/** The page's own design tokens: calm tints with a dark-mode version. */
export const BACKGROUND_CLASS: Record<Exclude<SectionBackgroundKind, 'photo'>, string> = {
  white: 'bg-card', grey: 'bg-secondary', blue: 'bg-primary-subtle', violet: 'bg-brand-secondary-subtle',
  green: 'bg-success-subtle', sand: 'bg-warning-subtle', rose: 'bg-destructive-subtle',
};

/** These draw their own colours or photo, so they have no choice here. */
const OWN_BACKGROUND: ReadonlySet<string> = new Set(['hero', 'banner', 'cta']);
export const hasBackgroundChoice = (type: string) => !OWN_BACKGROUND.has(type);

export interface SectionBackgroundChoice { kind: SectionBackgroundKind; photo: string }

/** The stored choice, or null for "as designed" (also a photo that was not added yet). */
export function sectionBackground(section: Record<string, unknown> | null | undefined): SectionBackgroundChoice | null {
  if (!section || !hasBackgroundChoice(String(section.type))) return null;
  const kind = SECTION_BACKGROUNDS.find((k) => k === section.bg);
  if (!kind) return null;
  const photo = typeof section.bgPhoto === 'string' ? section.bgPhoto : '';
  if (kind === 'photo') return photo ? { kind, photo } : null;
  return { kind, photo: '' };
}

/** Whether one of these sections has a photo behind it (Premium), from Studio's flat map of fields. */
export function usesPhotoBackground(sectionKeys: readonly string[], fields: Record<string, unknown> | null | undefined): boolean {
  return Boolean(fields) && sectionKeys.some((key) =>
    sectionBackground({ type: key, bg: fields![styleKey(key, 'bg')], bgPhoto: fields![styleKey(key, 'bgPhoto')] })?.kind === 'photo');
}
