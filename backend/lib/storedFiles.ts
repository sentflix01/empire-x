/**
 * lib/storedFiles.ts — deletes files a person uploaded, given the references
 * stored in their rows: private refs ("private:…") and public upload URLs.
 * Used after account deletion (audit F-014) and by the retention jobs. Never
 * throws: storage failures are logged and reported so a retry or a manual
 * clean-up can follow.
 *
 * Ownership (audit NB-576): rows such as a post's image_url accept any URL,
 * so a URL in a person's rows is not proof that they uploaded it. When the
 * caller says whose files these are (`ownerId`, or `owners` per reference), a
 * public upload is deleted only if the upload ledger (lib/uploadLedger.ts)
 * names that person. Anything else is left alone and counted as `external`.
 * Private refs are created only by the app for the owner's own folder, so
 * they are deleted as before.
 */
import logger from './logger';
import { deletePrivateFile, isPrivateRef } from './privateFiles';
import { deletePublicUpload } from '../middleware/upload';
import { forgetUploads, uploadKey, uploadRecords } from './uploadLedger';

export interface FileDeletionReport { deleted: number; external: number; failed: number }

export interface FileOwnership {
  /** Every reference belongs to this account. */
  ownerId?: string;
  /** The account each reference belongs to (moderation purge); null = unknown. */
  owners?: Map<string, string | null>;
}

export async function deleteStoredFiles(
  refs: Array<string | null | undefined>, ownership: FileOwnership = {},
): Promise<FileDeletionReport> {
  const report: FileDeletionReport = { deleted: 0, external: 0, failed: 0 };
  const unique = [...new Set(refs.filter((r): r is string => typeof r === 'string' && r.trim() !== ''))];
  const checkOwner = Boolean(ownership.ownerId || ownership.owners);
  let records = new Map<string, { owner_id: string }>();
  if (checkOwner) {
    try {
      records = await uploadRecords(unique.filter((r) => !isPrivateRef(r)));
    } catch (err) {
      // Without the ledger no public file can be shown to be the person's: keep them all.
      logger.error({ err: (err as Error).message }, 'stored file deletion: upload ledger unavailable, public files kept');
      records = new Map();
    }
  }
  let notOwned = 0;
  const gone: string[] = [];
  for (const ref of unique) {
    try {
      if (isPrivateRef(ref)) { await deletePrivateFile(ref); report.deleted++; continue; }
      if (checkOwner) {
        const expected = ownership.ownerId ?? ownership.owners?.get(ref) ?? null;
        const actual = records.get(uploadKey(ref))?.owner_id ?? null;
        if (!expected || !actual || actual.toLowerCase() !== expected.toLowerCase()) {
          notOwned++; report.external++; continue;
        }
      }
      if (await deletePublicUpload(ref)) { report.deleted++; gone.push(ref); }
      else report.external++;
    } catch (err) {
      report.failed++;
      // Log the kind of reference, never the URL itself (it may grant access).
      logger.error({ err: (err as Error).message, private: isPrivateRef(ref) }, 'stored file deletion failed');
    }
  }
  if (gone.length) {
    await forgetUploads(gone).catch((err) => logger.warn({ err: (err as Error).message }, 'stored file deletion: ledger rows not removed'));
  }
  if (notOwned) logger.info({ not_owned: notOwned }, 'stored file deletion: kept files the person did not upload');
  return report;
}
