/**
 * How a section with cards shows them (design options, step 2; DECISIONS
 * 2026-12-25). Stored on the section as `look`, not `layout`: older templates
 * already use that name for something else. "As designed" stores nothing.
 * The level of slides is enforced by backend/lib/builderSectionRequirements.js.
 */
export const SECTION_LAYOUTS = ['grid', 'list', 'slides'] as const;
export type SectionLayoutKind = (typeof SECTION_LAYOUTS)[number];

/** Sections drawn as simple cards. Forms, timelines, tables, questions and live bookings keep their own shape. */
const WITH_LAYOUT: ReadonlySet<string> = new Set([
  'items', 'services', 'gallery', 'pricing', 'team', 'features', 'process', 'stats', 'portfolio', 'branches',
  'caseStudies', 'partners', 'awards', 'industries', 'certifications', 'brands', 'good_to_know', 'latest_news',
]);
export const hasLayoutChoice = (type: string) => WITH_LAYOUT.has(type);

/** The stored choice, or null for "as designed". */
export function sectionLayout(section: Record<string, unknown> | null | undefined): SectionLayoutKind | null {
  if (!section || !hasLayoutChoice(String(section.type))) return null;
  return SECTION_LAYOUTS.find((k) => k === section.look) ?? null;
}
