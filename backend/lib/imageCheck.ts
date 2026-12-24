/**
 * lib/imageCheck.ts — optional check of uploaded photos (audit NB-093).
 *
 * After a photo is stored, a small copy (at most 512 px, no camera or location
 * data) goes to the same Cloudflare model that checks text (lib/clef.ts). A
 * high score for nudity or graphic violence puts one automated report about the
 * uploader in Admin → Reports. A person decides: the check never blocks,
 * hides or deletes anything, and an error or a full queue only skips a photo.
 *
 * Off unless IMAGE_CHECK=on and the Cloudflare keys are set, because photos
 * then leave our systems (project-brain/DECISIONS.md 2026-12-22, batch 32:
 * the owner decides, and the Privacy Policy must name it first).
 *
 * This does not find known child abuse images. That needs hash matching by an
 * approved service (docs/trust-safety/CONTENT_MODERATION_OPS.md §0).
 */
import defaultPool from '../db/pool';
import logger from './logger';
import { askClef, isConfigured } from './clef';

interface Queryable { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }
export interface UploadedImage { ownerId: string; url: string; data: Buffer; mimeType: string }

const CHECKED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
/** A score this high or higher makes a report. Loose or strict only after real results (see the ops doc). */
export const REPORT_AT = 0.85;
/** Photos waiting at once: each holds its file in memory, and the server has 512 MB. */
const MAX_WAITING = 10;
/** Per server and day. The free Cloudflare allowance is shared with the text check. */
const MAX_PER_DAY = 1000;
const TIMEOUT_MS = 10_000;

export function imageCheckOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.IMAGE_CHECK ?? '').trim().toLowerCase() === 'on' && isConfigured();
}

/** Nudity and violence scores (0 to 1), or null when the check could not be made. */
export async function scoreImage(data: Buffer): Promise<{ nudity: number; violence: number } | null> {
  const { default: sharp } = await import('sharp');
  // Re-encoding drops EXIF, so no location or camera data is sent.
  const small = await sharp(data, { limitInputPixels: 50_000_000 }).rotate()
    .resize(512, 512, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 75 }).toBuffer();
  const answers = await askClef({
    state: 'A photo a member uploaded to a social marketplace.',
    images: [`data:image/jpeg;base64,${small.toString('base64')}`],
    questions: {
      nudity: { type: 'noul', instructions: 'The image shows nudity or sexual activity' },
      violence: { type: 'noul', instructions: 'The image shows graphic violence, gore or a serious injury' },
    },
  }, TIMEOUT_MS);
  const score = (key: string): number | null => {
    const value = (answers?.[key] as { noul?: unknown } | undefined)?.noul;
    return typeof value === 'number' ? value : null;
  };
  const nudity = score('nudity'); const violence = score('violence');
  return nudity === null || violence === null ? null : { nudity, violence };
}

/** Checks one photo and reports it when a score is high. Returns true when it was reported. */
export async function checkImage(image: UploadedImage, db: Queryable = defaultPool): Promise<boolean> {
  const scores = await scoreImage(image.data);
  if (!scores || Math.max(scores.nudity, scores.violence) < REPORT_AT) return false;
  const percent = (n: number) => `${Math.round(n * 100)}%`;
  const note = `Photo check: nudity ${percent(scores.nudity)}, violence ${percent(scores.violence)}. ${image.url}`;
  // One open automated report per person: further photos are added to its note.
  await db.query(
    `INSERT INTO reports (reporter_id, is_automated, target_id, target_type, reason, details)
     VALUES (NULL, TRUE, $1, 'user', 'auto_flagged', $2)
     ON CONFLICT (target_type, target_id) WHERE is_automated AND status = 'pending'
     DO UPDATE SET details = left(concat_ws(E'\\n', reports.details, EXCLUDED.details), 4000)`,
    [image.ownerId, note],
  );
  return true;
}

let waiting: Promise<void> = Promise.resolve();
let queued = 0;
let day = '';
let checkedToday = 0;

/** Queues a photo, one at a time, without holding up the upload. Never throws. */
export function queueImageCheck(image: UploadedImage): boolean {
  if (!imageCheckOn() || !CHECKED_TYPES.has(image.mimeType)) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; checkedToday = 0; }
  if (queued >= MAX_WAITING || checkedToday >= MAX_PER_DAY) {
    logger.warn({ queued, checkedToday }, 'Photo check skipped: queue or daily limit reached');
    return false;
  }
  queued += 1; checkedToday += 1;
  waiting = waiting
    .then(() => checkImage(image)).then(() => undefined)
    .catch((err) => { logger.warn({ err: (err as Error).message }, 'Photo check failed'); })
    .finally(() => { queued -= 1; });
  return true;
}

/** Resolves when every queued photo has been handled (tests). */
export const imageChecksDone = (): Promise<void> => waiting;
