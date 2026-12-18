/**
 * Contact details and links on the page in Studio's Live preview (flag
 * studio_inline_details, DECISIONS 2026-12-18, Step 5 part 2): a phone
 * number, WhatsApp number, email, social link or video link of a section.
 * These have their own keyboards and checks (lib/builderFieldRules.ts), so
 * they are changed in a small box with a labelled field, not typed over.
 *
 * The page is drawn by the published site's own SectionRenderer, so Studio
 * finds the link that shows a field by its address (mailto:, tel:, wa.me or
 * the link itself) rather than changing how sections draw.
 */
import { getSectionType } from '@/lib/builderSections';
import { fieldRule, type FieldRule } from '@/lib/builderFieldRules';

export interface DetailField {
  key: string;
  label: string;
  rule: FieldRule;
  value: string;
}

/** The section's own phone, email and link fields with their current value (list entries are left out). */
export function detailFields(sectionKey: string, data: Record<string, unknown>): DetailField[] {
  const sec = getSectionType(sectionKey);
  if (!sec) return [];
  const out: DetailField[] = [];
  for (const f of sec.fields) {
    if (f.type !== 'text' && f.type !== 'textarea') continue;
    const rule = fieldRule(f.key, f.label);
    if (rule.kind === 'text') continue;
    const v = data[f.key];
    out.push({ key: f.key, label: f.label, rule, value: typeof v === 'string' ? v : '' });
  }
  return out;
}

const digits = (s: string) => s.replace(/\D/g, '');

/**
 * The link on the page that shows a field's value, outside `skip` (the
 * section toolbar); null when the field is empty or not drawn as a link
 * (a video shows a player, not its link).
 */
export function findDetailElement(root: HTMLElement, field: DetailField, skip?: Element | null): HTMLElement | null {
  const value = field.value.trim();
  if (!value) return null;
  const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]')).filter((a) => !(skip && skip.contains(a)));
  const href = (a: HTMLAnchorElement) => a.getAttribute('href') ?? '';
  if (field.rule.kind === 'email') {
    return links.find((a) => href(a).toLowerCase() === `mailto:${value.toLowerCase()}`) ?? null;
  }
  if (field.rule.kind === 'phone') {
    const d = digits(value);
    if (!d) return null;
    // WhatsApp numbers are drawn as a wa.me link; phone numbers as a tel: link.
    const whatsapp = /whatsapp/i.test(field.key) || /whatsapp/i.test(field.label);
    return links.find((a) => (whatsapp
      ? /^https:\/\/wa\.me\//i.test(href(a))
      : href(a).toLowerCase().startsWith('tel:')) && digits(href(a)) === d) ?? null;
  }
  return links.find((a) => href(a) === value) ?? null;
}
