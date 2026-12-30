/**
 * How Studio reads a stored website, live or from its history (Step 14), so a
 * restored version opens exactly as it did when it was live.
 */
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';
import { parseShowroomSections } from '@/lib/showroomSectionsCodec';
import { inPageOrder } from '@/lib/sitePages';

/** A website as Studio edits it. */
export interface SiteCopy { formData: Record<string, any>; activeSections: string[] }

/** The stored row as Studio's fields: its plain columns, then every section's own values. */
export function readStoredSite(data: Record<string, unknown>): { sections: string[]; fields: Record<string, unknown> } {
  const { keys, fields } = parseShowroomSections(data.sections);
  return {
    sections: inPageOrder(keys, fields),
    fields: {
      ...Object.fromEntries(Object.entries(data).filter(([key, v]) => key !== 'sections' && v !== null && v !== undefined && typeof v !== 'object')),
      ...(data.description ? { subtitle: data.description } : {}),
      ...fields,
    },
  };
}

/**
 * A version from the history. Its id and date are the version's, not the website's, so they stay out.
 * `defaults` fills fields the version never had; its sections are its own, even when there are none.
 */
export function readVersion(version: Record<string, unknown>, defaults: Record<string, any>): SiteCopy {
  const { sections, fields } = readStoredSite({ ...version, id: undefined, replaced_at: undefined });
  return { formData: { ...defaults, ...fields }, activeSections: sections };
}

const PLAN_RANK: Record<string, number> = { freemium: 0, normal: 1, premium: 2, pro: 3 };

/** The plan a version needs when the business's own plan does not cover it now; null when it does. */
export function planShort(activeSections: string[], plan: { tier?: string | null; current_period_end?: string | null }, now = Date.now(), kept?: readonly string[], fields?: Record<string, unknown>): string | null {
  const need = getSectionPlanRequirement(activeSections, kept, fields);
  const paidUntil = plan.current_period_end ? new Date(plan.current_period_end).getTime() : 0;
  const have = paidUntil > now ? PLAN_RANK[plan.tier ?? ''] ?? 0 : 0;
  return PLAN_RANK[need.tier] > have ? need.label : null;
}

export function siteFontFamilyName(formData: Record<string, unknown>): string {
  return typeof formData.siteFont === 'string' && formData.siteFont ? formData.siteFont : 'Inter';
}
