/**
 * sampleCommonsPhotos.ts: sample photos from Wikimedia Commons, for items the
 * Unsplash library has no fitting photo for (owner, 14 Dec 2026; DECISIONS
 * 2026-12-14 "Wikimedia Commons sample photos", Proposed).
 *
 * Only photos whose licence allows commercial use and needs no more than a
 * credit are used: public domain, CC0, CC BY and CC BY-SA. Never NC or ND.
 * Each is credited in Studio with its author, licence and Commons page
 * (lib/samplePhotoCredit.ts). They are examples like the Unsplash photos: the
 * address carries the nb-sample=1 marker, so a site cannot be published while
 * one is still in place.
 *
 * Edited by note/2026-12-11-sample-photos/scripts/commons_add.py from
 * ../commons_photos.json; gen.py and add_items.py do not touch this file.
 */

export interface CommonsPhoto {
  /** The file's path under /wikipedia/commons/, e.g. "4/4d/Krar.jpg". */
  path: string;
  /** The original's width in px (a thumbnail can not be wider). */
  width: number;
  /** The author, as the file page names them (plain text). */
  author: string;
  /** Short licence name, e.g. "CC BY-SA 4.0" or "Public domain". */
  license: string;
  /** The licence's address (empty for public domain). */
  licenseUrl: string;
}

/** Commons photo id ("wm-<page id>") -> the photo. */
export const COMMONS_PHOTOS: Record<string, CommonsPhoto> = {
};

/** Business type -> item name -> Commons photo id. Fills only items the Unsplash library has no photo for. */
export const COMMONS_ITEMS: Record<string, Record<string, string>> = {
};

/** The thumbnail widths Wikimedia serves (others are refused): the smallest one at least `width` is used. */
export const COMMONS_THUMB_WIDTHS = [330, 500, 960, 1280, 1920] as const;

const thumbWidth = (width: number) => COMMONS_THUMB_WIDTHS.find((w) => w >= width) ?? COMMONS_THUMB_WIDTHS[COMMONS_THUMB_WIDTHS.length - 1];

/** The hotlinked address of a Commons photo at about `width`, marked as a sample photo. */
export function commonsPhotoUrl(photo: CommonsPhoto, width: number): string {
  const w = thumbWidth(width);
  const file = photo.path.split('/').pop()!;
  if (w >= photo.width) return `https://upload.wikimedia.org/wikipedia/commons/${photo.path}?nb-sample=1`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${photo.path}/${w}px-${file}?nb-sample=1`;
}

const COMMONS_THUMB = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)(\d+)px-([^/?#]+)(\?.*)$/;

/** A Commons sample photo's address at a smaller width (never larger); any other address unchanged. */
export function smallCommonsPhoto(url: string, width: number): string {
  const m = COMMONS_THUMB.exec(url);
  if (!m) return url;
  const w = thumbWidth(width);
  return w < Number(m[2]) ? `${m[1]}${w}px-${m[3]}${m[4]}` : url;
}

/** The Commons file path ("4/4d/Krar.jpg") in a photo's address, original or thumbnail. */
export function commonsPathOf(url: string): string | null {
  const m = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2}\/[^/?#]+)/.exec(url);
  return m ? m[1] : null;
}
