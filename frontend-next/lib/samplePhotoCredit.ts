import { SAMPLE_PHOTO_CREDITS } from './samplePhotoCredits';
import { COMMONS_PHOTOS, commonsPathOf } from './sampleCommonsPhotos';
import { isSamplePhoto, samplePhotoId } from './samplePhotos';

// The photographer credits (about 2,000) are only needed in Studio. They live apart from lib/samplePhotos.ts,
// which public website pages also load, so visitors do not download them (tenth review, 11 Dec 2026).

/** Who to credit for a sample photo, and where (Unsplash guidelines; Commons licences ask for author, licence and source). */
export interface SamplePhotoCredit {
  name: string;
  /** The photographer's Unsplash profile, or the photo's Commons file page. */
  profileUrl: string;
  source: 'Unsplash' | 'Wikimedia Commons';
  sourceUrl: string;
  /** Commons only: the licence, e.g. "CC BY-SA 4.0", and its address. */
  license?: string;
  licenseUrl?: string;
}

const UTM = 'utm_source=nodbusiness&utm_medium=referral';
const BY_COMMONS_PATH = new Map(Object.values(COMMONS_PHOTOS).map((p) => [p.path, p]));

/** The credit for a sample photo, when known. */
export function samplePhotoCredit(value: unknown): SamplePhotoCredit | null {
  const id = samplePhotoId(value);
  const u = id ? SAMPLE_PHOTO_CREDITS[id] : undefined;
  if (u) {
    return {
      name: u.name,
      profileUrl: `https://unsplash.com/@${encodeURIComponent(u.username)}?${UTM}`,
      source: 'Unsplash',
      sourceUrl: `https://unsplash.com/?${UTM}`,
    };
  }
  if (!isSamplePhoto(value)) return null;
  const path = commonsPathOf(String(value));
  const c = path ? BY_COMMONS_PATH.get(path) : undefined;
  if (!c) return null;
  return {
    name: c.author,
    profileUrl: `https://commons.wikimedia.org/wiki/File:${c.path.split('/').pop()}`,
    source: 'Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/',
    license: c.license,
    licenseUrl: c.licenseUrl || undefined,
  };
}

/** The credits for a set of photo addresses: one per photographer and source, in first-seen order. */
export function samplePhotoCredits(urls: Iterable<unknown>): SamplePhotoCredit[] {
  const seen = new Map<string, SamplePhotoCredit>();
  for (const url of urls) {
    const c = samplePhotoCredit(url);
    if (!c) continue;
    const key = `${c.source}|${c.name}|${c.license ?? ''}`;
    if (!seen.has(key)) seen.set(key, c);
  }
  return [...seen.values()];
}
