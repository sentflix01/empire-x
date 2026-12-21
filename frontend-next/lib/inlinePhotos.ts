/**
 * Photos on the page in Studio's Live preview (DECISIONS 2026-12-18, Step 2
 * part 2, flag studio_inline_photos). As for words (lib/inlineTextFields.ts),
 * the page is drawn by the site's own SectionRenderer: Studio finds, inside a
 * section, the picture that shows each photo field and puts Change / Remove
 * buttons on it. The photo is saved through the same field as the form.
 *
 * A photo field is either the section's own (heroImage, aboutImage …) or a
 * photo of one entry in a list (an item's photo, a gallery picture …).
 */
import '@/lib/english/studio';
import { getSectionType } from '@/lib/builderSections';
import { resolveMediaUrl } from '@/lib/media';

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

/** Why a picked file cannot be used, as a translation key, or null when it is fine. */
export function photoFileProblem(file: File): 'studio.photo.wrongType' | 'studio.photo.tooBig' | null {
  if (!file.type.startsWith('image/')) return 'studio.photo.wrongType';
  if (file.size > PHOTO_MAX_BYTES) return 'studio.photo.tooBig';
  return null;
}

export interface PhotoSlot {
  /** The section field: the photo itself, or the list that holds it. */
  field: string;
  /** In a list: the entry and its photo field. */
  index?: number;
  sub?: string;
  /** The field's label (the list's label for list photos). */
  label: string;
  url: string;
}

/** Every photo a section shows, with where it is saved. */
export function photoSlots(sectionKey: string, data: Record<string, unknown>): PhotoSlot[] {
  const sec = getSectionType(sectionKey);
  if (!sec) return [];
  const out: PhotoSlot[] = [];
  for (const f of sec.fields) {
    const v = data[f.key];
    if (f.type === 'image') {
      if (typeof v === 'string' && v.trim()) out.push({ field: f.key, label: f.label, url: v });
    } else if (f.type === 'repeater' && Array.isArray(v)) {
      const subs = (f.itemFields ?? []).filter((x) => x.type === 'image');
      v.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        for (const s of subs) {
          const u = (item as Record<string, unknown>)[s.key];
          if (typeof u === 'string' && u.trim()) out.push({ field: f.key, index, sub: s.key, label: s.label, url: u });
        }
      });
    }
  }
  return out;
}

/** The value to save for a slot (a photo, or words in a list entry): the new value in place, keeping the rest of the list as it is. */
export function slotValue(slot: { field: string; index?: number; sub?: string }, data: Record<string, unknown>, url: string): unknown {
  if (slot.index === undefined || !slot.sub) return url;
  const list = Array.isArray(data[slot.field]) ? [...(data[slot.field] as unknown[])] : [];
  const item = list[slot.index];
  list[slot.index] = { ...(item && typeof item === 'object' ? item : {}), [slot.sub]: url };
  return list;
}

/** The address an <img> shows, without the image optimizer's wrapper. */
function imgAddress(img: HTMLImageElement): string[] {
  const raw = img.getAttribute('src') ?? '';
  const out = [raw];
  try {
    const u = new URL(raw, 'http://local.invalid');
    const inner = u.pathname.endsWith('/_next/image') ? u.searchParams.get('url') : null;
    if (inner) out.push(inner);
  } catch { /* keep raw */ }
  return out.map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
}

function sameAddress(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const strip = (s: string) => s.replace(/^https?:\/\/[^/]+/, '');
  return strip(a) === strip(b);
}

/**
 * The picture in `root` for each slot (one picture per slot, in page order),
 * outside `skip` (the section toolbar). Pictures with no size (a hidden slide)
 * are left out.
 */
export function findPhotoElements(root: HTMLElement, slots: PhotoSlot[], skip?: Element | null): Array<{ slot: PhotoSlot; img: HTMLImageElement }> {
  const imgs = Array.from(root.querySelectorAll('img')).filter((img) => !(skip && skip.contains(img)));
  const used = new Set<HTMLImageElement>();
  const out: Array<{ slot: PhotoSlot; img: HTMLImageElement }> = [];
  for (const slot of slots) {
    const want = [slot.url, resolveMediaUrl(slot.url) ?? ''].filter(Boolean);
    const img = imgs.find((el) => !used.has(el) && imgAddress(el).some((a) => want.some((w) => sameAddress(a, w))));
    if (!img) continue;
    const r = img.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    used.add(img);
    out.push({ slot, img });
  }
  return out;
}
