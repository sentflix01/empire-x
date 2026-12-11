import { SAMPLE_PHOTO_CREDITS } from './samplePhotoCredits';
import { samplePhotoId } from './samplePhotos';

// The photographer credits (about 1,900) are only needed in Studio. They live apart from lib/samplePhotos.ts,
// which public website pages also load, so visitors do not download them (tenth review, 11 Dec 2026).
/** The photographer to credit for a sample photo (Unsplash guidelines), when known. */
export function samplePhotoCredit(value: unknown): { name: string; username: string } | null {
  const id = samplePhotoId(value);
  return id ? SAMPLE_PHOTO_CREDITS[id] ?? null : null;
}
