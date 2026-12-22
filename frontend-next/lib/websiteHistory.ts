/**
 * How Studio reads a stored website, live or from its history (Step 14), so a
 * restored version opens exactly as it did when it was live.
 */
import { parseShowroomSections } from '@/lib/showroomSectionsCodec';

/** A website as Studio edits it. */
export interface SiteCopy { formData: Record<string, any>; activeSections: string[] }

/** The stored row as Studio's fields: its plain columns, then every section's own values. */
export function readStoredSite(data: Record<string, unknown>): { sections: string[]; fields: Record<string, unknown> } {
  const { keys, fields } = parseShowroomSections(data.sections);
  return {
    sections: keys,
    fields: {
      ...Object.fromEntries(Object.entries(data).filter(([key, v]) => key !== 'sections' && v !== null && v !== undefined && typeof v !== 'object')),
      ...(data.description ? { subtitle: data.description } : {}),
      ...fields,
    },
  };
}

/** A version from the history. Its id and date are the version's, not the website's, so they stay out. */
export function readVersion(version: Record<string, unknown>, defaults: SiteCopy): SiteCopy {
  const { sections, fields } = readStoredSite({ ...version, id: undefined, replaced_at: undefined });
  return { formData: { ...defaults.formData, ...fields }, activeSections: sections.length ? sections : defaults.activeSections };
}

export function siteFontFamilyName(formData: Record<string, unknown>): string {
  return typeof formData.siteFont === 'string' && formData.siteFont ? formData.siteFont : 'Inter';
}
