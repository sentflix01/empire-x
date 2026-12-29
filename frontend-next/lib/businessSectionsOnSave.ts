import { getTemplateById, type TemplateSection } from '@/lib/businessTemplates';
import { BUSINESS_LAYOUTS, parseLayoutTemplateId } from '@/lib/businessLayouts';

/** The sections a business had when the edit form loaded, and the template they came from. */
export interface LoadedBusinessSections { category: string; template: string; sections: TemplateSection[] }

/**
 * The sections to save with a business profile. A new business starts from its
 * template. An edit keeps the owner's current sections (owner, 16 Nov 2026:
 * "only use the user's current updated sections, not new sample"); only picking
 * another template starts again from that template. A new category or business
 * type alone keeps them: the owner may already have edited the wording. A
 * business without sections stays without them, never filled with samples.
 *
 * `template` is either an older template id from lib/businessTemplates.ts or a
 * `layout:<id>` from lib/businessLayouts.ts, filled with the business type.
 */
export function businessSectionsToSave(
  { isEdit, loaded, category, template, businessType = '' }: { isEdit: boolean; loaded: LoadedBusinessSections | null; category: string; template: string; businessType?: string },
): TemplateSection[] {
  if (isEdit && loaded && loaded.template === template) {
    return loaded.sections;
  }
  const layout = parseLayoutTemplateId(template);
  if (layout) return BUSINESS_LAYOUTS[layout].build(businessType || 'Our Business');
  return getTemplateById(category, template)?.sections || [];
}

/** The business details that fill a fresh template. */
export interface SectionBusinessFields {
  business_name?: string;
  business_description?: string;
  business_contact_email?: string;
  business_contact_phone?: string;
  business_address?: string;
}

/** Fill template sections with the business's real name, description and contact details. */
export function personalizeSections(sections: TemplateSection[], biz: SectionBusinessFields): TemplateSection[] {
  return sections.map((s) => {
    const copy: TemplateSection = { ...s, items: s.items ? s.items.map(i => ({ ...i })) : undefined };
    if (copy.type === "hero") {
      copy.title = biz.business_name || copy.title;
      copy.subtitle = biz.business_description?.slice(0, 120) || copy.subtitle;
    }
    if (copy.type === "about" || copy.type === "story") {
      copy.content = biz.business_description || copy.content || "";
    }
    if (copy.type === "contact") {
      copy.email = biz.business_contact_email || copy.email || "";
      copy.phone = biz.business_contact_phone || copy.phone || "";
      copy.location = biz.business_address || copy.location || "";
    }
    return copy;
  });
}

/**
 * What Business Create saves: a fresh template filled with the business's
 * details, or the owner's own sections exactly as they are. Filling the
 * owner's sections would overwrite their edited hero title with the business
 * name on every save.
 */
export function finalBusinessSections(
  args: Parameters<typeof businessSectionsToSave>[0],
  biz: SectionBusinessFields,
): TemplateSection[] {
  const sections = businessSectionsToSave(args);
  return sections === args.loaded?.sections ? sections : personalizeSections(sections, biz);
}
