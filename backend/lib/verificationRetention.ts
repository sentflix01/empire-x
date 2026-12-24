/**
 * lib/verificationRetention.ts — how long identity-verification images are
 * kept (audit NB-472; DECISIONS 2026-12-18, "Identity documents are deleted
 * 30 days after the review decision", owner: "Fix and use 30 days").
 *
 *   - Reviewed: the selfie and ID document of an approved or rejected
 *     request are deleted VERIFICATION_DOC_RETENTION_DAYS (default 30) after
 *     the decision (resolved_at). The row stays as the text record: type,
 *     status, dates, reviewer and documents_deleted_at (migrate117.js).
 *   - Held: nothing is deleted while an active evidence hold covers the user
 *     (evidence_holds target_type 'user'); the next run after release does it.
 *   - Pending: kept until the review decision.
 *   - Unsubmitted: a file uploaded through POST /api/verification/documents
 *     that no request points at is deleted once it is older than
 *     ORPHAN_UPLOAD_HOURS (24). This also retries files whose deletion
 *     failed before, since their row no longer points at them.
 *   - Account deletion: the whole verification/<userId>/ folder goes after
 *     the deletion commits (deleteVerificationFolder), not only the two
 *     files the row pointed at.
 *   - Withdrawal (withdrawVerification, POST /api/verification/withdraw):
 *     the person withdraws consent. A pending request becomes 'withdrawn';
 *     a reviewed one keeps its status and badge. Either way the images and
 *     the whole folder are deleted at once, or, while an evidence hold
 *     covers the user, as soon as the hold is released (consent_withdrawn_at,
 *     migrate118.js).
 *
 * runVerificationCleanup() runs daily as the `verification-cleanup`
 * scheduled job (routes/internalJobs.ts, .github/workflows/scheduled-jobs.yml)
 * and writes one `verification.documents_purge` audit row with counts when
 * it deleted anything. Deleted images cannot be restored; database backups
 * keep only the references, not the images.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';
import { deleteStoredFiles } from './storedFiles';
import { heldSql } from './moderationRetention';
import { isPrivateRef, listPrivateFiles, privateFilesAvailable } from './privateFiles';

type Queryable = Pick<PoolClient, 'query'>;

export const VERIFICATION_FOLDER = 'verification';
/** Unsubmitted uploads older than this are deleted. */
export const ORPHAN_UPLOAD_HOURS = 24;
/** Reviewed requests whose images are deleted per run; the next run takes the rest. */
export const REVIEWED_BATCH = 500;
/** Unsubmitted files deleted per run. */
export const ORPHAN_BATCH = 2000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Days after the review decision; VERIFICATION_DOC_RETENTION_DAYS, default 30, at least 1. */
export function verificationRetentionDays(): number {
  const raw = Number(process.env.VERIFICATION_DOC_RETENTION_DAYS);
  return Number.isInteger(raw) && raw >= 1 ? raw : 30;
}

export interface VerificationCleanupResult {
  retention_days: number;
  /** Reviewed requests whose image references were cleared. */
  reviewed_requests: number;
  /** Unsubmitted or left-over files found and deleted. */
  orphans_found: number;
  files: { deleted: number; external: number; failed: number };
  /** True when private storage is not configured, so no file could be listed. */
  storage_unavailable: boolean;
}

function addReport(into: VerificationCleanupResult['files'], add: VerificationCleanupResult['files']): void {
  into.deleted += add.deleted; into.external += add.external; into.failed += add.failed;
}

/**
 * Clears the image references of reviewed requests past retention, then
 * deletes the files. References are cleared first, in one statement that
 * re-checks the status, so a request re-opened in between keeps its files;
 * a file whose deletion fails is left unreferenced and the orphan sweep
 * deletes it on a later run.
 */
async function purgeReviewed(db: Queryable, days: number, result: VerificationCleanupResult): Promise<void> {
  const { rows } = await db.query(
    `WITH due AS (
       SELECT vr.id, vr.selfie_url, vr.id_document_url FROM verification_requests vr
        WHERE ((vr.status IN ('approved', 'rejected') AND vr.resolved_at < NOW() - make_interval(days => $1::int))
               OR vr.status = 'withdrawn' OR vr.consent_withdrawn_at IS NOT NULL)
          AND vr.status <> 'pending'
          AND (vr.selfie_url IS NOT NULL OR vr.id_document_url IS NOT NULL)
          AND NOT ${heldSql('user', 'vr.user_id')}
        ORDER BY vr.resolved_at
        LIMIT $2
        FOR UPDATE SKIP LOCKED)
     UPDATE verification_requests vr
        SET selfie_url = NULL, id_document_url = NULL, documents_deleted_at = NOW(), updated_at = NOW()
       FROM due
      WHERE vr.id = due.id AND vr.status <> 'pending'
     RETURNING due.selfie_url AS selfie_ref, due.id_document_url AS id_ref`,
    [days, REVIEWED_BATCH],
  );
  result.reviewed_requests = rows.length;
  const refs = (rows as Array<{ selfie_ref: string | null; id_ref: string | null }>).flatMap((r) => [r.selfie_ref, r.id_ref]);
  // Refs still used by another row (never expected; kept safe) are not deleted.
  const unique = [...new Set(refs.filter((r): r is string => Boolean(r)))];
  if (!unique.length) return;
  const used = await referencedRefs(db, unique);
  addReport(result.files, await deleteStoredFiles(unique.filter((r) => !used.has(r))));
}

/** The refs in `refs` that a verification request still points at. */
async function referencedRefs(db: Queryable, refs: string[]): Promise<Set<string>> {
  if (!refs.length) return new Set();
  const { rows } = await db.query(
    `SELECT selfie_url AS ref FROM verification_requests WHERE selfie_url = ANY($1::text[])
      UNION SELECT id_document_url FROM verification_requests WHERE id_document_url = ANY($1::text[])`,
    [refs],
  );
  return new Set((rows as Array<{ ref: string }>).map((r) => r.ref));
}

/**
 * Deletes files under verification/<user>/ older than ORPHAN_UPLOAD_HOURS
 * that no request points at. Users under an evidence hold are skipped.
 */
async function purgeOrphans(db: Queryable, result: VerificationCleanupResult): Promise<void> {
  const cutoff = Date.now() - ORPHAN_UPLOAD_HOURS * 60 * 60 * 1000;
  const folders = (await listPrivateFiles(VERIFICATION_FOLDER)).filter((e) => e.ref === null && UUID.test(e.name));
  if (!folders.length) return;
  const { rows: heldRows } = await db.query(
    `SELECT target_id::text AS id FROM evidence_holds
      WHERE target_type = 'user' AND target_id = ANY($1::uuid[]) AND released_at IS NULL AND hold_until > NOW()`,
    [folders.map((f) => f.name)],
  );
  const held = new Set((heldRows as Array<{ id: string }>).map((r) => r.id.toLowerCase()));
  let budget = ORPHAN_BATCH;
  for (const folder of folders) {
    if (budget <= 0) break;
    if (held.has(folder.name.toLowerCase())) continue;
    const old = (await listPrivateFiles(`${VERIFICATION_FOLDER}/${folder.name}`))
      .filter((e) => e.ref && isPrivateRef(e.ref) && e.createdAt && e.createdAt.getTime() < cutoff)
      .map((e) => e.ref as string);
    if (!old.length) continue;
    const used = await referencedRefs(db, old);
    const orphans = old.filter((r) => !used.has(r)).slice(0, budget);
    if (!orphans.length) continue;
    budget -= orphans.length;
    result.orphans_found += orphans.length;
    addReport(result.files, await deleteStoredFiles(orphans));
  }
}

/** Daily job: reviewed images past retention, then unsubmitted uploads. */
export async function runVerificationCleanup(db: Queryable = pool): Promise<VerificationCleanupResult> {
  const result: VerificationCleanupResult = {
    retention_days: verificationRetentionDays(),
    reviewed_requests: 0,
    orphans_found: 0,
    files: { deleted: 0, external: 0, failed: 0 },
    storage_unavailable: !privateFilesAvailable(),
  };
  await purgeReviewed(db, result.retention_days, result);
  if (!result.storage_unavailable) await purgeOrphans(db, result);
  else logger.warn('verification cleanup: private storage is not configured; unsubmitted uploads were not checked');

  if (result.reviewed_requests > 0 || result.files.deleted > 0 || result.files.failed > 0) {
    logger.info({ ...result }, 'verification cleanup: identity images past retention deleted');
    await auditLog({
      actor_id: null, actor_email: null, action: 'verification.documents_purge', entity_type: 'verification_request', entity_id: null,
      metadata: { ...result },
    });
  }
  if (result.files.failed > 0) logger.warn({ failed: result.files.failed }, 'verification cleanup: some files could not be deleted; the next run retries them');
  return result;
}

/**
 * Account deletion: deletes every file under verification/<userId>/,
 * including uploads that were never submitted. Call only after the deletion
 * committed. Never throws; returns counts like deleteStoredFiles.
 */
export async function deleteVerificationFolder(userId: string): Promise<{ deleted: number; external: number; failed: number }> {
  const report = { deleted: 0, external: 0, failed: 0 };
  if (!UUID.test(userId) || !privateFilesAvailable()) return report;
  try {
    const files = (await listPrivateFiles(`${VERIFICATION_FOLDER}/${userId}`))
      .filter((e) => e.ref && isPrivateRef(e.ref)).map((e) => e.ref as string);
    if (files.length) addReport(report, await deleteStoredFiles(files));
  } catch (err) {
    report.failed++;
    logger.error({ err: (err as Error).message }, 'verification folder deletion failed; the daily verification-cleanup job retries it');
  }
  return report;
}

export interface WithdrawResult {
  /** 'nothing' when there is no pending request and no stored image to withdraw. */
  outcome: 'withdrawn' | 'documents_deleted' | 'nothing';
  /** False while an evidence hold keeps the images; they go when it is released. */
  documents_deleted: boolean;
  request_id: string | null;
}

/**
 * The person withdraws consent to identity verification (owner, 18 Dec 2026:
 * "Add withdraw button"). A pending request is closed as 'withdrawn'; an
 * approved or rejected one keeps its status (and badge) but loses its images.
 * Images and every other file in verification/<userId>/ are deleted after
 * the commit, unless an evidence hold covers the user.
 */
export async function withdrawVerification(userId: string): Promise<WithdrawResult> {
  const client = await pool.connect();
  let row: { id: string; status: string; selfie_url: string | null; id_document_url: string | null } | undefined;
  let held = false;
  try {
    await client.query('BEGIN');
    ({ rows: [row] } = await client.query(
      `SELECT id, status, selfie_url, id_document_url FROM verification_requests
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [userId],
    ));
    const hasImages = Boolean(row?.selfie_url || row?.id_document_url);
    if (!row || (row.status !== 'pending' && !hasImages)) {
      await client.query('ROLLBACK');
      return { outcome: 'nothing', documents_deleted: false, request_id: row?.id ?? null };
    }
    held = (await client.query(`SELECT ${heldSql('user', '$1::uuid')} AS held`, [userId])).rows[0].held === true;
    await client.query(
      `UPDATE verification_requests
          SET status = CASE WHEN status = 'pending' THEN 'withdrawn' ELSE status END,
              resolved_at = CASE WHEN status = 'pending' THEN NOW() ELSE resolved_at END,
              consent_withdrawn_at = NOW(),
              selfie_url = CASE WHEN $2 THEN selfie_url ELSE NULL END,
              id_document_url = CASE WHEN $2 THEN id_document_url ELSE NULL END,
              documents_deleted_at = CASE WHEN $2 THEN documents_deleted_at ELSE NOW() END,
              updated_at = NOW()
        WHERE id = $1`,
      [row.id, held],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  const files = { deleted: 0, external: 0, failed: 0 };
  if (!held) {
    // Legacy public URLs live outside the folder; private files are all inside it.
    addReport(files, await deleteStoredFiles([row.selfie_url, row.id_document_url].filter((r) => r && !isPrivateRef(r))));
    addReport(files, await deleteVerificationFolder(userId));
  }
  await auditLog({
    actor_id: userId, action: 'verification.withdraw', entity_type: 'verification_request', entity_id: row.id,
    metadata: { previous_status: row.status, documents_deleted: !held, files },
  });
  return { outcome: row.status === 'pending' ? 'withdrawn' : 'documents_deleted', documents_deleted: !held, request_id: row.id };
}
