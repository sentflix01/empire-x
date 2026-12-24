/**
 * lib/storedFiles.ts — deletes files a person uploaded, given the references
 * stored in their rows: private refs ("private:…") and public upload URLs.
 * Used after account deletion (audit F-014) and by the removed-content purge.
 * Never throws: storage failures are logged and reported so a retry or a
 * manual clean-up can follow.
 *
 * Ownership (audit NB-576; DECISIONS 2026-12-23): a reference in a person's
 * rows is not proof that they uploaded the file. A post's image_url accepts
 * any URL, and a forwarded chat photo keeps the first sender's reference. When
 * the caller says whose files these are (`ownerId`, or `owners` per reference):
 *   - a public upload is deleted only if the upload ledger
 *     (lib/uploadLedger.ts) names that person;
 *   - with `ownerId` (account deletion), a file that other content still uses
 *     stays (lib/fileUses.ts). This is what protects a forwarded chat photo.
 *     The purge does its own check for other uses before it calls this.
 * Anything kept is counted as `external`.
 */
import logger from './logger';
import { PRIVATE_REF_PREFIX, deletePrivateFile, isPrivateRef } from './privateFiles';
import { deletePublicUpload } from '../middleware/upload';
import { forgetUploads, handOverUpload, uploadKey, uploadRecords } from './uploadLedger';
import { filesInUse } from './fileUses';

export interface FileDeletionReport { deleted: number; external: number; failed: number }

/** 'kept': not theirs, or someone else uses it. 'evidence': only a kept record of their own uses it, for now. */
export type FileOutcome = 'deleted' | 'kept' | 'evidence' | 'failed';

export interface FileOwnership {
  /** Every reference belongs to this account, which is being deleted. */
  ownerId?: string;
  /** The account, or accounts, whose removed content held each reference (moderation purge); null = unknown. */
  owners?: Map<string, string | string[] | null>;
  /** Told what happened to each reference. */
  onResult?: (ref: string, outcome: FileOutcome) => void;
}

/** Folders whose files are never shared content: identity documents always go with the account. */
const ALWAYS_PERSONAL = `${PRIVATE_REF_PREFIX}verification/`;

export async function deleteStoredFiles(
  refs: Array<string | null | undefined>, ownership: FileOwnership = {},
): Promise<FileDeletionReport> {
  const report: FileDeletionReport = { deleted: 0, external: 0, failed: 0 };
  let unique = [...new Set(refs.filter((r): r is string => typeof r === 'string' && r.trim() !== ''))];
  if (!unique.length) return report;
  const settle = (ref: string, outcome: FileOutcome): void => ownership.onResult?.(ref, outcome);

  if (ownership.ownerId || ownership.owners) {
    let records = new Map<string, { owner_id: string }>();
    let ledgerDown = false;
    try {
      records = await uploadRecords(unique.filter((r) => !isPrivateRef(r)));
    } catch (err) {
      // Without the ledger no public file can be shown to be the person's: keep them all.
      ledgerDown = true;
      logger.error({ err: (err as Error).message }, 'stored file deletion: upload ledger unavailable, public files kept');
    }
    const own = unique.filter((ref) => {
      if (isPrivateRef(ref)) return true;
      const uploader = records.get(uploadKey(ref))?.owner_id.toLowerCase();
      const expected = ownership.ownerId ?? ownership.owners?.get(ref) ?? [];
      return Boolean(uploader) && [expected].flat().some((id) => id.toLowerCase() === uploader);
    });
    const notOwned = unique.length - own.length;
    if (notOwned) logger.info({ not_owned: notOwned }, 'stored file deletion: kept files the person did not upload');
    if (ledgerDown) report.failed += notOwned; else report.external += notOwned;
    for (const ref of unique) if (!own.includes(ref)) settle(ref, ledgerDown ? 'failed' : 'kept');
    unique = own;
  }

  if (ownership.ownerId) {
    const shareable = unique.filter((r) => !r.startsWith(ALWAYS_PERSONAL));
    try {
      const inUse = await filesInUse(shareable, ownership.ownerId);
      for (const [ref, user] of inUse) {
        report.external++;
        settle(ref, user ? 'kept' : 'evidence');
        // The file now goes with the account that still uses it.
        if (user && !isPrivateRef(ref)) await handOverUpload(ref, user);
      }
      unique = unique.filter((r) => !inUse.has(r));
    } catch (err) {
      // Deleting cannot be undone: when the check fails, keep the files and report them.
      logger.error({ err: (err as Error).message }, 'stored file deletion: could not check for other uses, files kept');
      report.failed += shareable.length;
      for (const ref of shareable) settle(ref, 'failed');
      unique = unique.filter((r) => r.startsWith(ALWAYS_PERSONAL));
    }
  }

  const gone: string[] = [];
  for (const ref of unique) {
    try {
      if (isPrivateRef(ref)) { await deletePrivateFile(ref); report.deleted++; settle(ref, 'deleted'); continue; }
      if (await deletePublicUpload(ref)) { report.deleted++; gone.push(ref); settle(ref, 'deleted'); } else { report.external++; settle(ref, 'kept'); }
    } catch (err) {
      report.failed++;
      settle(ref, 'failed');
      // Log the kind of reference, never the URL itself (it may grant access).
      logger.error({ err: (err as Error).message, private: isPrivateRef(ref) }, 'stored file deletion failed');
    }
  }
  if (gone.length && (ownership.ownerId || ownership.owners)) {
    await forgetUploads(gone).catch((err) => logger.warn({ err: (err as Error).message }, 'stored file deletion: ledger rows not removed'));
  }
  return report;
}
