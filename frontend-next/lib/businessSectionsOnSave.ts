import { getTemplateById, type TemplateSection } from '@/lib/businessTemplates';
import { BUSINESS_LAYOUTS, parseLayoutTemplateId } from '@/lib/businessLayouts';

/** The sections a business had when the edit form loaded, and the template they came from. */
export interface LoadedBusinessSections { category: string; template: string; sections: TemplateSection[] }

/**
 * The sections to save with a business profile. A new business starts from its
 * template. An edit keeps the owner's current sections (owner, 16 Nov 2026:
 * "only use the user's current updated sections, not new sample"); only a new
 * category or template starts again from that template (a new business type
 * alone keeps them: the owner may already have edited the wording).
 *
 * `template` is either an older template id from lib/businessTemplates.ts or a
 * `layout:<id>` from lib/businessLayouts.ts, filled with the business type.
 */
export function businessSectionsToSave(
  { isEdit, loaded, category, template, businessType = '' }: { isEdit: boolean; loaded: LoadedBusinessSections | null; category: string; template: string; businessType?: string },
): TemplateSection[] {
  if (isEdit && loaded && loaded.sections.length > 0 && loaded.category === category && loaded.template === template) {
    return loaded.sections;
  }
  const layout = parseLayoutTemplateId(template);
  if (layout) return BUSINESS_LAYOUTS[layout].build(businessType || 'Our Business');
  return getTemplateById(category, template)?.sections || [];
}
