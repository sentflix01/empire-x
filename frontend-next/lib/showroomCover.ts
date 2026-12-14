/**
 * showroomCover.ts: the picture a published site gets as its cover
 * (`showrooms.cover_image`). The business feed card shows it at the top, and
 * share previews use it.
 *
 * Order (owner, 14 Dec 2026, DECISIONS "Feed cover uses the top photo first"):
 *   1. the top-of-page background photo (hero), when the page shows the hero;
 *   2. the About photo;
 *   3. the first gallery photo.
 * Before this, only About and Gallery counted, so a site without those
 * sections (every Starter sample) had no picture in the feed.
 * To go back, drop the hero line in `coverCandidates`.
 */

type Fields = Record<string, unknown>;

/** A picture address the site may use: https, or a path on this site. */
const isUsable = (u: unknown): u is string => typeof u === 'string' && /^(https:\/\/|\/(?!\/))/.test(u);

function coverCandidates(fields: Fields, activeSections?: readonly string[]): unknown[] {
  const showsHero = !activeSections || activeSections.includes('hero');
  const gallery = Array.isArray(fields.galleryImages) ? (fields.galleryImages as Array<{ url?: unknown } | null>) : [];
  return [
    showsHero ? fields.heroImage : undefined,
    fields.aboutImage,
    ...gallery.map((g) => g?.url),
  ];
}

/** The cover picture for a site's form data, or undefined when it has no usable photo. */
export function showroomCoverImage(fields: Fields, activeSections?: readonly string[]): string | undefined {
  return coverCandidates(fields, activeSections).find(isUsable);
}
