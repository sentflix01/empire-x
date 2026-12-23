import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import logger from '../lib/logger';
import { requireAuth } from '../middleware/auth';
import upload, { uploadFile, isCloudStorageConfigured, validateFileBytes, SIGNATURE_BYTES, deletePublicUpload, ownUploadPath } from '../middleware/upload';
import { recordUpload } from '../lib/uploadLedger';
import { queueImageCheck } from '../lib/imageCheck';
import { signDemoAssetToken } from '../middleware/demoEnvironment';

const router = Router();

/** Most files one multi-upload request may carry (product galleries use up to 6). */
export const MAX_FILES_PER_REQUEST = 10;

interface StoredFile { url: string; filename: string; mimetype: string; size: number }

/** First bytes of the upload, for the content-signature check (SEC-005). */
function readHead(file: Express.Multer.File): Buffer | null {
  // Cloud storage keeps the file in memory; local disk storage needs a read.
  if (file.buffer) return file.buffer;
  const filePath = file.path ? ownUploadPath(file.path) : null;
  if (!filePath) return null;
  try {
    const fs = require('fs') as typeof import('fs');
    const fd = fs.openSync(filePath, 'r');
    const head = Buffer.alloc(SIGNATURE_BYTES);
    fs.readSync(fd, head, 0, SIGNATURE_BYTES, 0);
    fs.closeSync(fd);
    return head;
  } catch {
    return null; // non-fatal — skip the check when the disk file cannot be read
  }
}

async function removeLocalCopy(file: Express.Multer.File): Promise<void> {
  const filePath = file.path ? ownUploadPath(file.path) : null;
  if (!filePath) return;
  const fs = require('fs/promises') as typeof import('fs/promises');
  await fs.rm(filePath, { force: true }).catch(() => undefined);
}

/** Returns an error message when the file's real content does not match its declared type. */
async function contentError(file: Express.Multer.File): Promise<string | null> {
  const head = readHead(file);
  return head ? validateFileBytes(head, file.mimetype) : null;
}

/** Stores a checked file and returns its public URL. Throws when no storage is configured. */
async function storeFile(req: Request, file: Express.Multer.File): Promise<StoredFile> {
  let url: string;
  if (isCloudStorageConfigured() && file.buffer) {
    url = await uploadFile(file.buffer, file.originalname, file.mimetype, req.demoSession?.id);
  } else if (file.path) {
    // Local disk fallback
    const path = require('path') as typeof import('path');
    const relativePath = path.relative(path.join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads'), file.path)
      .split(path.sep)
      .map(encodeURIComponent)
      .join('/');
    const apiBase = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
    const assetToken = req.demoSession
      ? `?demo_asset=${encodeURIComponent(signDemoAssetToken(req.demoSession.id, decodeURIComponent(relativePath)))}`
      : '';
    url = `${apiBase}/uploads/${relativePath}${assetToken}`;
  } else {
    throw Object.assign(new Error('Upload failed — no storage configured'), { statusCode: 500 });
  }
  // Who uploaded it: account deletion deletes only the person's own files, and
  // stories take only the person's own uploads (NB-576, NB-532). Without the
  // record the file could never be deleted with the account, so the upload fails.
  try {
    await recordUpload(req.user!.id, url, file.mimetype, file.size ?? null);
  } catch (err) {
    await deletePublicUpload(url).catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'upload: could not record the uploader');
    throw Object.assign(new Error('Upload failed. Try again.'), { statusCode: 500 });
  }
  // Optional photo check for the report queue (NB-093); off by default, never holds up the upload.
  if (file.buffer && !req.demoSession) queueImageCheck({ ownerId: req.user!.id, url, data: file.buffer, mimeType: file.mimetype });
  return { url, filename: file.originalname, mimetype: file.mimetype, size: file.size };
}

function sendUploadError(res: Response, err: unknown): void {
  logger.error({ err: (err as Error).message }, 'Upload error');
  const status = (err as { statusCode?: number }).statusCode ?? 500;
  res.status(status).json({ error: (err as Error).message ?? 'Upload failed' });
}

/**
 * Runs a multer handler and turns its limit errors into clear 4xx answers
 * instead of a generic failure (a photo over the size limit used to reach the
 * global error handler and come back as a 500).
 */
function withUploadErrors(handler: ReturnType<typeof upload.single>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, (err?: unknown) => {
      if (!err) { next(); return; }
      if (err instanceof multer.MulterError) {
        const tooLarge = err.code === 'LIMIT_FILE_SIZE';
        const tooMany = err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT';
        res.status(tooLarge ? 413 : 400).json({
          error: tooLarge ? 'The file is too large.'
            : tooMany ? `Send at most ${MAX_FILES_PER_REQUEST} files, in the field "files" (one file in "file" for a single upload).`
            : err.message,
          code: err.code,
        });
        return;
      }
      const status = (err as { statusCode?: number }).statusCode ?? 400;
      res.status(status).json({ error: (err as Error).message, code: (err as { code?: string }).code });
    });
  };
}

/** One file in the `file` field. */
const acceptFile = withUploadErrors(upload.single('file'));
/** Up to MAX_FILES_PER_REQUEST files in the `files` field. */
const acceptFiles = withUploadErrors(upload.array('files', MAX_FILES_PER_REQUEST));

router.post('/', requireAuth, acceptFile, async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) { res.status(400).json({ error: 'No file uploaded. Use multipart/form-data with field name "file".' }); return; }

    const magicError = await contentError(file);
    if (magicError) {
      await removeLocalCopy(file);
      res.status(415).json({ error: magicError, code: 'MAGIC_BYTE_MISMATCH' });
      return;
    }

    res.json(await storeFile(req, file));
  } catch (err) {
    sendUploadError(res, err);
  }
});

/**
 * POST /api/upload/multiple — several photos in one request (product galleries).
 * Every file passes the same content check as a single upload; if any fails,
 * nothing is stored. Answers { files: [{ url, filename, mimetype, size }] } in
 * the order the files were sent.
 */
router.post('/multiple', requireAuth, acceptFiles, async (req: Request, res: Response) => {
  const files = (Array.isArray(req.files) ? req.files : []) as Express.Multer.File[];
  try {
    if (!files.length) { res.status(400).json({ error: 'No files uploaded. Use multipart/form-data with field name "files".' }); return; }

    for (const [index, file] of files.entries()) {
      const magicError = await contentError(file);
      if (magicError) {
        await Promise.all(files.map(removeLocalCopy));
        res.status(415).json({ error: `${file.originalname}: ${magicError}`, code: 'MAGIC_BYTE_MISMATCH', index });
        return;
      }
    }

    const stored: StoredFile[] = [];
    for (const file of files) stored.push(await storeFile(req, file));
    res.json({ files: stored });
  } catch (err) {
    sendUploadError(res, err);
  }
});

module.exports = router;
module.exports.MAX_FILES_PER_REQUEST = MAX_FILES_PER_REQUEST;
