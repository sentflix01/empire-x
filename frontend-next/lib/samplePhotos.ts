import { SAMPLE_PHOTO_CREDITS } from './samplePhotoCredits';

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
  return typeof value === 'string' && /^https:\/\//.test(value) && value.includes(SAMPLE_PHOTO_MARKER);
}

const SECTION_NAMES: Record<string, string> = {
  hero: 'Top of your page', about: 'About us', gallery: 'Photo gallery', items: 'Products', services: 'Services',
  menu: 'Menu', rooms: 'Rooms', tours: 'Tours', team: 'Team', portfolio: 'Our work', before_after: 'Before and after',
  offer: 'Offer', properties: 'Properties', vehicles_for_sale: 'Vehicles for sale', animals: 'Animals',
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
    visit(section, SECTION_NAMES[type] ?? (type.replace(/_/g, ' ') || 'A section'), 0);
  });
  return [...found];
}

/** The Unsplash photo id in a sample photo's address ("photo-1504674900247-…"; some sit under "flagged/"). */
export function samplePhotoId(value: unknown): string | null {
  if (!isSamplePhoto(value)) return null;
  const m = /^https:\/\/images\.unsplash\.com\/(?:flagged\/)?([A-Za-z0-9_-]+)/.exec(String(value));
  return m ? m[1] : null;
}

/** The photographer to credit for a sample photo (Unsplash guidelines), when known. */
export function samplePhotoCredit(value: unknown): { name: string; username: string } | null {
  const id = samplePhotoId(value);
  return id ? SAMPLE_PHOTO_CREDITS[id] ?? null : null;
}

/** What the owner reads when Publish finds sample photos still in place. */
export function samplePhotoMessage(places: string[]): string {
  if (!places.length) return 'Replace the sample photos with your own, or remove them, then publish.';
  const shown = places.slice(0, 4).join('; ');
  const more = places.length > 4 ? ` and ${places.length - 4} more` : '';
  return `Your site still has sample photos (${shown}${more}). They are examples only: replace each with your own photo, or remove it, then publish.`;
}
