import { copyLabel } from '@/lib/sectionCopies';
import { getSectionType } from './builderSections';
import { tx } from './tx';

/**
 * Sample photos in templates (owner decision, 10 Dec 2026): each of the 300
 * templates shows real example photos (cover, products, rooms, work), so the
 * template looks like a real business of its type. They are examples only:
 * a site cannot be published while one is still in place, so visitors never
 * see a stock photo presented as the business's own (showroom audit
 * 2026-11-14, finding 8).
 *
 * A sample photo is recognised by the `nb-sample=1` marker in its address.
 * Backend copy (the rule the server enforces): backend/lib/samplePhotos.ts.
 * Keep the two in step (test/samplePhotos.test.ts checks parity).
 */

export const SAMPLE_PHOTO_MARKER = 'nb-sample=1';

/** True for an address that is one of the templates' sample photos. */
export function isSamplePhoto(value: unknown): boolean {
  // The marker as its own address parameter, in any case: "nb-sample=10" or "xnb-sample=1" is not it (ninth review).
  return typeof value === 'string' && /^https:\/\//.test(value) && /[?&]nb-sample=1(?=$|[&#])/i.test(value);
}

// The section names owners see in Studio.
const sectionName = (type: string) => {
  const label = getSectionType(type)?.label;
  return label && tx(`builder.sections.${type}.label`, label);
};

/**
 * Where sample photos are still in place, in words for the owner: "Top of
 * your page", "Products: Linen shirt". Empty means the site can be published.
 */
export function findSamplePhotos(sections: unknown): string[] {
  let list: unknown = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const found = new Set<string>();
  const visit = (node: unknown, where: string, depth: number): void => {
    if (depth > 6 || node === null || node === undefined) return;
    if (isSamplePhoto(node)) { found.add(where); return; }
    if (Array.isArray(node)) { node.forEach((child) => visit(child, where, depth + 1)); return; }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name : typeof obj.title === 'string' && depth > 0 ? obj.title : '';
    const here = depth > 0 && name.trim() ? `${where}: ${name.trim().slice(0, 60)}` : where;
    Object.values(obj).forEach((child) => visit(child, here, depth + 1));
  };
  list.forEach((section) => {
    if (!section || typeof section !== 'object') return;
    const type = String((section as Record<string, unknown>).type ?? '');
    const name = sectionName(type) ?? (type.replace(/_/g, ' ') || tx('builder.publish.aSection', 'A section'));
    visit(section, copyLabel(name, (section as Record<string, unknown>).copy), 0);
  });
  return [...found];
}

/** Every sample photo address in a value (strings, arrays and objects, any depth), in order, once each. */
export function samplePhotosIn(value: unknown): string[] {
  const found = new Set<string>();
  const visit = (node: unknown, depth: number): void => {
    if (depth > 8 || node === null || node === undefined) return;
    if (typeof node === 'string') { if (isSamplePhoto(node)) found.add(node); return; }
    if (Array.isArray(node)) { node.forEach((child) => visit(child, depth + 1)); return; }
    if (typeof node === 'object') Object.values(node as Record<string, unknown>).forEach((child) => visit(child, depth + 1));
  };
  visit(value, 0);
  return [...found];
}

/** The Unsplash photo id in a sample photo's address ("photo-1504674900247-…"; some sit under "flagged/"). */
export function samplePhotoId(value: unknown): string | null {
  if (!isSamplePhoto(value)) return null;
  const m = /^https:\/\/images\.unsplash\.com\/(?:flagged\/)?([A-Za-z0-9_-]+)/.exec(String(value));
  return m ? m[1] : null;
}

/** What the owner reads when Publish finds sample photos still in place. */
export function samplePhotoMessage(places: string[]): string {
  if (!places.length) return tx('builder.publish.samplePhotosNone', 'Replace the sample photos with your own, or remove them, then publish.');
  const shown = places.slice(0, 4).join('; ');
  const more = places.length > 4 ? ` ${tx('builder.publish.andMore', 'and {{count}} more', { count: places.length - 4 })}` : '';
  return tx('builder.publish.samplePhotos', 'Your site still has sample photos ({{places}}). They are examples only: replace each with your own photo, or remove it, then publish.', { places: shown + more });
}
