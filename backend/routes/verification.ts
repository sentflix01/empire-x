import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { buildRateLimitStore } from '../lib/rateLimitStore';
import pool from '../db/pool';
import { validationError } from '../lib/apiError';
import logger from '../lib/logger';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { personProfileJoin } from '../lib/personProfile';
import { fileFilter, validateFileBytes } from '../middleware/upload';
import {
  DEFAULT_LINK_SECONDS, PRIVATE_FILE_MIME_TYPES, isPrivateRef, listPrivateFiles, privateFileLink, storePrivateFile,
} from '../lib/privateFiles';
import { deleteStoredFiles } from '../lib/storedFiles';
import { auditLog } from '../lib/auditLogger';
import { withdrawVerification } from '../lib/verificationRetention';
import { isAdminWithMfa } from '../lib/adminMfa';

/**
 * Identity verification (audit F-013).
 *
 * Selfies and identity documents are stored privately (lib/privateFiles.ts).
 * The verification_requests.selfie_url and id_document_url columns hold a
 * private reference ("private:verification/<user>/<file>"), never a public URL.
 * Only the owner and admins can get a short-lived link to view them
 * (owner decision 2026-11-06: admins only). Every admin view, approval and
 * rejection writes an audit row.
 *
 * Retention (audit NB-472, owner decision 2026-12-18 "Fix and use 30 days"):
 * the images are deleted VERIFICATION_DOC_RETENTION_DAYS (30) after approval
 * or rejection, uploads never submitted are deleted after 24 hours, and the
 * whole verification/<user>/ folder goes with the account
 * (lib/verificationRetention.ts). The row stays as the text record, with
 * documents_deleted_at set (migrate117.js). The person can withdraw at any
 * time (POST /withdraw): images are deleted at once (migrate118.js).
 * Older rows may still hold public URLs until
 * scripts/migrate-verification-documents.ts moves them.
 */
const router = Router();

const MAX_DOCUMENT_MB = 10;
const privateUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (!PRIVATE_FILE_MIME_TYPES.includes(file.mimetype)) {
      cb(Object.assign(new Error('Upload a photo (JPEG, PNG, WebP, HEIC) or a PDF.'), { code: 'UNSUPPORTED_FILE_TYPE', statusCode: 415 }));
      return;
    }
    // Same extension/type agreement rules as every other upload.
    fileFilter!(req, file, cb);
  },
  limits: { fileSize: MAX_DOCUMENT_MB * 1024 * 1024, files: 1 },
});

function acceptDocument(req: Request, res: Response, next: NextFunction): void {
  privateUpload.single('file')(req, res, (err?: unknown) => {
    if (!err) { next(); return; }
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? `The file is larger than ${MAX_DOCUMENT_MB} MB.` : err.message, code: err.code });
      return;
    }
    res.status((err as { statusCode?: number }).statusCode ?? 400).json({ error: (err as Error).message, code: (err as { code?: string }).code });
  });
}

const ownPrefix = (userId: string) => `private:verification/${userId}/`;

/**
 * One account may not fill private storage (NB-473): at most
 * DOCUMENT_UPLOADS_PER_HOUR uploads an hour, and at most
 * MAX_UNSUBMITTED_DOCUMENTS uploaded files that no request uses yet (a selfie
 * and an ID, each retaken once). Unsubmitted files are deleted after 24 hours
 * (lib/verificationRetention.ts), which frees the allowance.
 */
const DOCUMENT_UPLOADS_PER_HOUR = 10;
const MAX_UNSUBMITTED_DOCUMENTS = 4;
const documentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: DOCUMENT_UPLOADS_PER_HOUR, standardHeaders: true, legacyHeaders: false,
  // Tests upload many files as one user; the cap below is tested instead.
  skip: () => process.env.NODE_ENV === 'test',
  store: buildRateLimitStore('verification-docs:', 'sensitive'),
  // Runs after requireAuth, so every request has a user.
  keyGenerator: (req: Request) => `verification-docs:${req.user?.id ?? 'none'}`,
  message: { error: 'Too many document uploads. Try again in an hour.', code: 'DOCUMENT_UPLOAD_LIMIT' },
});

/** Files under the person's verification folder that no request points at. */
async function unsubmittedDocuments(userId: string): Promise<number> {
  const files = (await listPrivateFiles(`verification/${userId}`)).filter((e) => e.ref).map((e) => e.ref as string);
  if (!files.length) return 0;
  const { rows } = await pool.query(
    `SELECT selfie_url AS ref FROM verification_requests WHERE user_id = $1 AND selfie_url = ANY($2::text[])
      UNION SELECT id_document_url FROM verification_requests WHERE user_id = $1 AND id_document_url = ANY($2::text[])`,
    [userId, files],
  );
  const used = new Set((rows as Array<{ ref: string }>).map((r) => r.ref));
  return files.filter((f) => !used.has(f)).length;
}

/** Rows leave the API without storage references; viewers use GET /:id/documents. */
function withoutDocumentRefs<T extends Record<string, unknown>>(row: T): Omit<T, 'selfie_url' | 'id_document_url'> & { has_selfie: boolean; has_id_document: boolean } {
  const { selfie_url, id_document_url, ...rest } = row;
  return { ...rest, has_selfie: Boolean(selfie_url), has_id_document: Boolean(id_document_url) };
}

/** POST /api/verification/documents — store one selfie or identity document privately. */
router.post('/documents', requireAuth, documentLimiter, acceptDocument, async (req: Request, res: Response) => {
  const file = req.file;
  const kind = (req.body as { kind?: string }).kind;
  if (kind !== 'selfie' && kind !== 'id') { res.status(400).json({ error: 'kind must be "selfie" or "id"' }); return; }
  if (!file) { res.status(400).json({ error: 'No file uploaded. Use multipart/form-data with field name "file".' }); return; }
  try {
    const mismatch = await validateFileBytes(file.buffer, file.mimetype);
    if (mismatch) { res.status(415).json({ error: mismatch, code: 'MAGIC_BYTE_MISMATCH' }); return; }
    if (await unsubmittedDocuments(req.user!.id) >= MAX_UNSUBMITTED_DOCUMENTS) {
      res.status(429).json({
        error: 'You have photos waiting that are not sent yet. Send your request, or wait a day and upload again.',
        code: 'TOO_MANY_UNSUBMITTED_DOCUMENTS',
      });
      return;
    }
    const ref = await storePrivateFile(`verification/${req.user!.id}`, file.buffer, file.mimetype);
    res.status(201).json({ ref, kind });
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    logger.error({ err: (err as Error).message }, 'verification document upload failed');
    res.status(status).json({ error: status === 503 ? 'Document upload is temporarily unavailable.' : 'Could not store the document' });
  }
});

router.post('/request', requireAuth, async (req: Request, res: Response) => {
  const body = req.body as Record<string, string>;
  const { verification_type = 'personal', supporting_docs, reason } = body;
  const selfieRef = body.selfie_ref ?? body.selfie_url;
  const idRef = body.id_document_ref ?? body.id_document_url;
  const validTypes = ['personal', 'business', 'creator', 'official'];
  if (!validTypes.includes(verification_type)) {
    res.status(400).json({ error: `Invalid verification_type. Must be: ${validTypes.join(', ')}` }); return;
  }
  // Only documents this person uploaded through POST /documents are accepted;
  // public URLs are refused so identity documents never become public again.
  const mine = (ref: unknown): ref is string => isPrivateRef(ref) && ref.startsWith(ownPrefix(req.user!.id));
  if (!mine(selfieRef) || !mine(idRef)) {
    res.status(400).json({ error: 'Upload the selfie and the ID document first (POST /api/verification/documents), then send their references.' }); return;
  }
  try {
    const { rows: existing } = await pool.query(
      'SELECT id,status,selfie_url,id_document_url FROM verification_requests WHERE user_id=$1 ORDER BY created_at DESC',
      [req.user!.id],
    );
    if (existing.some((r) => r.status === 'pending')) { res.status(409).json({ error: 'You already have a pending verification request' }); return; }
    const params = [req.user!.id, verification_type, selfieRef, idRef, supporting_docs ?? null, reason ?? null];
    // migrate13 declares UNIQUE(user_id): a user whose earlier request was
    // resolved re-opens that row instead of inserting a second one.
    const { rows } = existing.length
      ? await pool.query(
        `UPDATE verification_requests
            SET verification_type=$2, selfie_url=$3, id_document_url=$4, supporting_docs=$5, reason=$6,
                status='pending', admin_note=NULL, reviewed_by=NULL, reviewed_at=NULL, resolved_at=NULL,
                documents_deleted_at=NULL, consent_withdrawn_at=NULL, created_at=NOW(), updated_at=NOW()
          WHERE id=$7 AND user_id=$1 RETURNING *`,
        [...params, existing[0].id],
      )
      : await pool.query(
        `INSERT INTO verification_requests (user_id,verification_type,selfie_url,id_document_url,supporting_docs,reason)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        params,
      );
    // Documents from the replaced request are no longer needed.
    if (existing.length) {
      const replaced = [existing[0].selfie_url, existing[0].id_document_url].filter((r) => r && r !== selfieRef && r !== idRef);
      if (replaced.length) await deleteStoredFiles(replaced);
    }
    res.status(201).json(withoutDocumentRefs(rows[0]));
  } catch { res.status(500).json({ error: 'Failed to submit verification request' }); }
});

// Shape consumed by frontend-next/components/profile/VerificationRequest.tsx.
router.get('/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows: profile } = await pool.query(
      'SELECT is_verified, verification_type, verified_at FROM user_profiles WHERE user_id=$1',
      [req.user!.id],
    );
    const { rows: request } = await pool.query(
      `SELECT id, status, verification_type, admin_note, created_at, COALESCE(resolved_at, reviewed_at) AS reviewed_at,
              (selfie_url IS NOT NULL OR id_document_url IS NOT NULL) AS has_documents
         FROM verification_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`,
      [req.user!.id],
    );
    res.json({
      is_verified: Boolean(profile[0]?.is_verified),
      verification_type: profile[0]?.verification_type ?? null,
      verified_at: profile[0]?.verified_at ?? null,
      request: request[0] ?? null,
    });
  } catch { res.status(500).json({ error: 'Failed to fetch verification status' }); }
});

/**
 * POST /api/verification/withdraw — the person withdraws consent. A pending
 * request is closed as 'withdrawn'; for a reviewed request the images are
 * deleted and the result (and badge) stays. 409 when there is nothing to
 * withdraw. `documents_deleted` is false only while the images must be kept
 * for a safety review; they are deleted when it ends.
 */
router.post('/withdraw', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await withdrawVerification(req.user!.id);
    if (result.outcome === 'nothing') { res.status(409).json({ error: 'There is no request or stored photo to withdraw.' }); return; }
    res.json({ success: true, outcome: result.outcome, documents_deleted: result.documents_deleted });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'verification withdraw failed');
    res.status(500).json({ error: 'Could not withdraw the verification request' });
  }
});

router.get('/my-request', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM verification_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`,
      [req.user!.id],
    );
    res.json(rows[0] ? withoutDocumentRefs(rows[0]) : null);
  } catch { res.status(500).json({ error: 'Failed to fetch verification request' }); }
});

const QUEUE_STATUSES = ['pending', 'approved', 'rejected', 'withdrawn'] as const;

/**
 * GET /api/verification — the admin review queue (NB-471). `status` one of
 * pending (default), approved, rejected, withdrawn; `limit` 1–100 (default 50),
 * `offset`. Waiting requests come oldest first, so none waits forever; decided
 * ones newest first. Document references are never returned: the reviewer
 * opens them through GET /:id/documents (short-lived links, audited).
 */
router.get('/', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const q = req.query as Record<string, string | undefined>;
  const status = q.status ?? 'pending';
  if (!(QUEUE_STATUSES as readonly string[]).includes(status)) {
    validationError(res, `status must be one of: ${QUEUE_STATUSES.join(', ')}`, [{ field: 'status', message: 'Unknown status.' }]); return;
  }
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? '', 10) || 50));
  const offset = Math.max(0, Number.parseInt(q.offset ?? '', 10) || 0);
  try {
    const order = status === 'pending' ? 'vr.created_at ASC' : 'COALESCE(vr.reviewed_at, vr.updated_at) DESC';
    const { rows } = await pool.query(
      `SELECT vr.*,u.email,up.display_name,up.avatar_url,reviewer.email AS reviewed_by_email,
              (SELECT COUNT(*)::int FROM verification_requests w WHERE w.status='pending') AS pending_total
         FROM verification_requests vr
         JOIN users u ON u.id=vr.user_id ${personProfileJoin('vr.user_id', 'up')}
         LEFT JOIN users reviewer ON reviewer.id=vr.reviewed_by
        WHERE vr.status=$1 ORDER BY ${order}, vr.id LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );
    res.json(rows.map(withoutDocumentRefs));
  } catch { res.status(500).json({ error: 'Failed to fetch requests' }); }
});

/**
 * GET /api/verification/:id/documents — short-lived links for the request's
 * owner or an admin. Links expire after DEFAULT_LINK_SECONDS.
 */
router.get('/:id/documents', requireAuth, async (req: Request, res: Response) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(req.params.id))) { res.status(404).json({ error: 'Request not found' }); return; }
  try {
    const { rows } = await pool.query(
      'SELECT user_id, selfie_url, id_document_url FROM verification_requests WHERE id=$1',
      [req.params.id],
    );
    const row = rows[0] as { user_id: string; selfie_url: string | null; id_document_url: string | null } | undefined;
    // Same answer for "missing" and "not yours", so request IDs cannot be probed.
    if (!row || (row.user_id !== req.user!.id && !isAdminWithMfa(req.user))) { res.status(404).json({ error: 'Request not found' }); return; }
    if (row.user_id !== req.user!.id) {
      // Who opened whose identity documents, and when (NB-472). No file references in the log.
      await auditLog({
        actor_id: req.user!.id, actor_email: req.user!.email ?? null, action: 'verification.documents_view',
        entity_type: 'verification_request', entity_id: String(req.params.id),
        metadata: { user_id: row.user_id, selfie: Boolean(row.selfie_url), id_document: Boolean(row.id_document_url) },
        ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
      });
    }
    const link = async (ref: string | null) => {
      if (!ref) return null;
      if (isPrivateRef(ref)) return { url: await privateFileLink(ref), expires_in: DEFAULT_LINK_SECONDS };
      return { url: ref, legacy: true }; // public URL from before F-013; moved by the migration script
    };
    res.set('Cache-Control', 'private, no-store');
    res.json({ selfie: await link(row.selfie_url), id_document: await link(row.id_document_url) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'verification document link failed');
    res.status((err as { statusCode?: number }).statusCode === 503 ? 503 : 500).json({ error: 'Could not create document links' });
  }
});

/**
 * The admin's decision (NB-474). One transaction: the request, the badge and
 * the audit row change together.
 *  - approve: only a pending request (409 once decided or withdrawn);
 *  - reject: a pending or approved request; rejecting an approved one removes
 *    the badge, the same as revoking it from the admin screen.
 */
async function decide(req: Request, res: Response, decision: 'approved' | 'rejected'): Promise<void> {
  const id = String(req.params.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(404).json({ error: 'Request not found' }); return; }
  const { note } = (req.body ?? {}) as { note?: string };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [row] } = await client.query<{ user_id: string; status: string; verification_type: string }>(
      'SELECT user_id, status, verification_type FROM verification_requests WHERE id=$1 FOR UPDATE', [id],
    );
    if (!row) { await client.query('ROLLBACK'); res.status(404).json({ error: 'Request not found' }); return; }
    const allowed = decision === 'approved' ? ['pending'] : ['pending', 'approved'];
    if (!allowed.includes(row.status)) {
      await client.query('ROLLBACK');
      res.status(409).json({
        error: row.status === 'withdrawn' ? 'The person withdrew this request.' : `This request is already ${row.status}.`,
        status: row.status,
      });
      return;
    }
    await client.query(
      `UPDATE verification_requests
          SET status=$2, admin_note=$3, resolved_at=NOW(), reviewed_by=$4, reviewed_at=NOW(), updated_at=NOW()
        WHERE id=$1`,
      [id, decision, note ?? null, req.user!.id],
    );
    const badgeRevoked = decision === 'rejected' && row.status === 'approved';
    if (decision === 'approved') {
      // The badge lives on the profile only. users.is_verified is the email
      // check that sign-in and password reset rely on: never touched here.
      await client.query('UPDATE user_profiles SET is_verified=TRUE,verification_type=$1,verified_at=NOW() WHERE user_id=$2', [row.verification_type, row.user_id]);
    } else if (badgeRevoked) {
      await client.query(
        'UPDATE user_profiles SET is_verified=FALSE,verification_type=NULL,verified_at=NULL,verification_note=NULL WHERE user_id=$1', [row.user_id],
      );
    }
    await client.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata, ip_address, user_agent)
       VALUES ($1,$2,$3,'verification_request',$4,$5,$6,$7)`,
      [req.user!.id, req.user!.email ?? null, decision === 'approved' ? 'verification.approve' : 'verification.reject', id,
        JSON.stringify({ user_id: row.user_id, verification_type: row.verification_type, previous_status: row.status, badge_revoked: badgeRevoked, note: note ?? null }),
        req.ip ?? null, req.get('user-agent') ?? null],
    );
    await client.query('COMMIT');
    res.json({ success: true, badge_revoked: badgeRevoked });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message, decision }, 'verification decision failed');
    res.status(500).json({ error: decision === 'approved' ? 'Failed to approve request' : 'Failed to reject request' });
  } finally {
    client.release();
  }
}

router.put('/:id/approve', requireAuth, requireAdmin, (req: Request, res: Response) => decide(req, res, 'approved'));
router.put('/:id/reject', requireAuth, requireAdmin, (req: Request, res: Response) => decide(req, res, 'rejected'));

module.exports = router;
