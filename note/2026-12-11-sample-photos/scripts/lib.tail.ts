import { COMMONS_ITEMS, COMMONS_PHOTOS, FLICKR_PHOTOS, commonsPhotoUrl, flickrPhotoUrl } from './sampleCommonsPhotos';

const WIDTH = { hero: 1600, about: 1200, gallery: 1200, item: 800 } as const;

/** The hotlinked address of a library photo at a width, marked as a sample photo (Unsplash, or Commons and Flickr: lib/sampleCommonsPhotos.ts). */
export function samplePhotoUrl(id: string, width: number): string {
  const commons = COMMONS_PHOTOS[id];
  if (commons) return commonsPhotoUrl(commons, width);
  const flickr = FLICKR_PHOTOS[id];
  if (flickr) return flickrPhotoUrl(flickr, width);
  const entry = PHOTOS[id];
  if (!entry) return '';
  const [path, ixid] = entry.split('|');
  return `https://images.unsplash.com/${path}?ixid=${IXID_PREFIX}${ixid}&ixlib=rb-4.1.0&auto=format&fit=crop&w=${width}&q=80&nb-sample=1`;
}

/** Every library photo id (for tests): Unsplash, then Commons, then Flickr. */
export const SAMPLE_PHOTO_IDS: readonly string[] = [...Object.keys(PHOTOS), ...Object.keys(COMMONS_PHOTOS), ...Object.keys(FLICKR_PHOTOS)];

/** Repeaters whose entries can carry a photo, and the key of that photo. */
const ITEM_LISTS: Array<[list: string, photoKey: string]> = [
  ['items', 'photo'], ['dishes', 'photo'], ['services', 'photo'], ['portfolio', 'image'],
  ['units', 'photo'], ['animals', 'photo'], ['vehicles', 'photo'],
];

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();

/**
 * The sample's form data with the type's example photos in place: the top of
 * the page, About, the gallery, and each item the library has a photo for
 * (matched by its sample name). Photos the sample already has are kept.
 * About and gallery photos go only into a sample that shows those sections:
 * the share picture is taken from them, and a sample photo the owner cannot
 * see in Studio could not be replaced and would block publishing.
 */
export function withSamplePhotos(templateName: string, formData: Record<string, any>, activeSections?: readonly string[]): Record<string, any> {
  const lib = SAMPLE_PHOTO_LIBRARY[templateName];
  if (!lib) return formData;
  const out: Record<string, any> = { ...formData };
  if (lib.hero && !out.heroImage) out.heroImage = samplePhotoUrl(lib.hero, WIDTH.hero);
  const shows = (key: string) => !activeSections || activeSections.includes(key);
  if (lib.about && shows('about') && !out.aboutImage) out.aboutImage = samplePhotoUrl(lib.about, WIDTH.about);
  if (lib.gallery?.length && shows('gallery') && !(Array.isArray(out.galleryImages) && out.galleryImages.length)) {
    out.galleryImages = lib.gallery.map((id) => ({ url: samplePhotoUrl(id, WIDTH.gallery), caption: '' }));
  }
  // Commons photos fill only the items the Unsplash library has none for.
  const byName = new Map(Object.entries({ ...COMMONS_ITEMS[templateName], ...lib.items }).map(([name, id]) => [norm(name), id]));
  if (byName.size) {
    for (const [list, key] of ITEM_LISTS) {
      if (!Array.isArray(out[list])) continue;
      out[list] = out[list].map((entry: any) => {
        if (!entry || typeof entry !== 'object' || entry[key]) return entry;
        const id = byName.get(norm(entry.name ?? entry.title));
        return id ? { ...entry, [key]: samplePhotoUrl(id, WIDTH.item) } : entry;
      });
    }
  }
  return out;
}
