/**
 * lib/uploadLedger.ts — records who uploaded each public file (migrate120.js).
 *
 * Used to:
 * - delete only a person's own uploads when their account or their removed
 *   content is deleted (lib/storedFiles.ts, audit NB-576);
 * - accept story media only from the person's own uploads (NB-532, ownUpload;
 *   the story route starts using it with the readiness audit branch).
 *
 * A URL is stored without its query string or fragment: local demo uploads
 * carry a signed ?demo_asset token that changes, the file does not.
 */
import defaultPool from '../db/pool';
import logger from './logger';

interface Queryable { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; rowCount?: number | null }> }

export interface UploadRecord { url: string; owner_id: string; mime_type: string | null }

/** The URL as the ledger stores it: trimmed, no query string, no fragment. */
export function uploadKey(url: string): string {
  return url.trim().split(/[?#]/)[0];
}

/** Records a file the person just uploaded. A URL already recorded keeps its first owner. */
export async function recordUpload(
  ownerId: string, url: string, mimeType: string | null, sizeBytes: number | null, db: Queryable = defaultPool,
): Promise<void> {
  await db.query(
    `INSERT INTO uploaded_files (url, owner_id, mime_type, size_bytes) VALUES ($1, $2, $3, $4)
     ON CONFLICT (url) DO NOTHING`,
    [uploadKey(url), ownerId, mimeType, sizeBytes],
  );
}

/**
 * Records a file right after it was stored. Without the record the file could
 * never be deleted with the account, so on failure the file is removed again
 * and the upload fails.
 */
export async function recordUploadOrDiscard(
  ownerId: string, url: string, mimeType: string | null, sizeBytes: number | null, discard: (url: string) => Promise<unknown>,
): Promise<void> {
  try {
    await recordUpload(ownerId, url, mimeType, sizeBytes);
  } catch (err) {
    await discard(url).catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'upload: could not record the uploader');
    throw Object.assign(new Error('Upload failed. Try again.'), { statusCode: 500 });
  }
}

/** Ledger rows for these URLs, keyed by uploadKey(url). URLs never recorded are absent. */
export async function uploadRecords(urls: string[], db: Queryable = defaultPool): Promise<Map<string, UploadRecord>> {
  const keys = [...new Set(urls.filter((u) => typeof u === 'string' && u.trim()).map(uploadKey))];
  if (!keys.length) return new Map();
  const { rows } = await db.query(
    'SELECT url, owner_id::text AS owner_id, mime_type FROM uploaded_files WHERE url = ANY($1::text[])',
    [keys],
  );
  return new Map((rows as UploadRecord[]).map((r) => [r.url, r]));
}

/** The ledger row when this person uploaded the file, otherwise null. */
export async function ownUpload(ownerId: string, url: string, db: Queryable = defaultPool): Promise<UploadRecord | null> {
  if (typeof url !== 'string' || !url.trim()) return null;
  const record = (await uploadRecords([url], db)).get(uploadKey(url));
  return record && record.owner_id.toLowerCase() === ownerId.toLowerCase() ? record : null;
}

/** Forgets files that were deleted, so no link to an erased account stays behind. */
export async function forgetUploads(urls: string[], db: Queryable = defaultPool): Promise<void> {
  const keys = [...new Set(urls.map(uploadKey))];
  if (keys.length) await db.query('DELETE FROM uploaded_files WHERE url = ANY($1::text[])', [keys]);
}

/** The uploader's account is deleted but someone else still uses the file: it now goes with that account. */
export async function handOverUpload(url: string, newOwnerId: string, db: Queryable = defaultPool): Promise<void> {
  await db.query('UPDATE uploaded_files SET owner_id = $2 WHERE url = $1', [uploadKey(url), newOwnerId]);
}
