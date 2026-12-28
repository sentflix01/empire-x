/**
 * lib/chatMedia.ts — Private chat photos (DECISIONS.md 2026-12-09, decision 5; NB-077).
 *
 * A chat photo is uploaded to private storage (lib/privateFiles.ts) under
 * `messages/<conversation>/<sender>/<random>.<ext>`; the message row stores the
 * reference ("private:…"), never a public URL. Whoever reads the message gets
 * a link signed at read time: valid 1 hour for members, 60 seconds when a site
 * admin or moderator looks at a conversation they are not in. Signed links
 * cannot be revoked one by one, so they are kept short.
 *
 * In production without PRIVATE_SUPABASE_BUCKET, uploads fail closed with 503
 * (code PRIVATE_STORAGE_UNAVAILABLE) and the server log says what to set.
 * Older photos sent before this change are public URLs until
 * scripts/migrate-chat-photos.ts moves them.
 */
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import logger from './logger';
import { FORM_FIELD_LIMITS, fileFilter } from '../middleware/upload';
import { isPrivateRef, privateFileLinks, PRIVATE_REF_PREFIX } from './privateFiles';

/** Link lifetime for conversation members. */
export const CHAT_PHOTO_LINK_SECONDS = 60 * 60;
/** Link lifetime in moderator and admin views. */
export const MODERATOR_PHOTO_LINK_SECONDS = 60;
export const MAX_CHAT_PHOTO_MB = 10;
export const CHAT_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

/** Message types whose content may be a stored file. */
const MEDIA_TYPES = new Set(['image', 'file']);

/** Storage prefix for one sender's photos in one conversation. */
export function chatPhotoPrefix(conversationId: string, senderId: string): string {
  return `messages/${conversationId}/${senderId}`;
}

/**
 * True when `ref` is a photo this sender uploaded for this conversation, so a
 * message cannot point at another chat's file or a file someone else stored.
 */
export function isOwnChatPhotoRef(ref: unknown, conversationId: string, senderId: string): ref is string {
  return isPrivateRef(ref) && ref.startsWith(`${PRIVATE_REF_PREFIX}${chatPhotoPrefix(conversationId, senderId)}/`);
}

const photoUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (!CHAT_PHOTO_MIME_TYPES.includes(file.mimetype)) {
      cb(Object.assign(new Error('Send a photo (JPEG, PNG, WebP or HEIC).'), { code: 'UNSUPPORTED_FILE_TYPE', statusCode: 415 }));
      return;
    }
    // Same extension/type agreement rules as every other upload.
    fileFilter!(req, file, cb);
  },
  limits: { fileSize: MAX_CHAT_PHOTO_MB * 1024 * 1024, files: 1, parts: 6, ...FORM_FIELD_LIMITS },
});

/** Multipart middleware: one photo in the field "file", kept in memory. */
export function acceptChatPhoto(req: Request, res: Response, next: NextFunction): void {
  photoUpload.single('file')(req, res, (err?: unknown) => {
    if (!err) { next(); return; }
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? `The photo is larger than ${MAX_CHAT_PHOTO_MB} MB.` : err.message, code: err.code });
      return;
    }
    res.status((err as { statusCode?: number }).statusCode ?? 400).json({ error: (err as Error).message, code: (err as { code?: string }).code });
  });
}

type MessageLike = { type?: unknown; content?: unknown };
export type SignedMessage<T> = T & { media_expires_at?: string; media_unavailable?: boolean };

/**
 * Replaces the private reference in each photo/file message with a link that
 * expires after `ttlSeconds`, and adds `media_expires_at`. Messages that are
 * not stored privately (text, cards, older public photos) are returned as they
 * are. If a link cannot be made, the message keeps no reference
 * (`content: null`, `media_unavailable: true`) rather than failing the page.
 * Call only after the reader's access to these messages was checked.
 */
export async function signMessageMedia<T extends MessageLike>(rows: T[], ttlSeconds: number): Promise<Array<SignedMessage<T>>> {
  const at = rows
    .map((row, i) => (row && MEDIA_TYPES.has(String(row.type)) && isPrivateRef(row.content) ? i : -1))
    .filter((i) => i >= 0);
  if (!at.length) return rows as Array<SignedMessage<T>>;
  let links: Array<string | null>;
  try {
    links = await privateFileLinks(at.map((i) => rows[i].content as string), ttlSeconds);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'chat photo links could not be signed');
    links = at.map(() => null);
  }
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  const out = rows.slice() as Array<SignedMessage<T>>;
  at.forEach((rowIndex, n) => {
    const link = links[n];
    out[rowIndex] = link
      ? { ...rows[rowIndex], content: link, media_expires_at: expiresAt } as SignedMessage<T>
      : { ...rows[rowIndex], content: null, media_unavailable: true } as SignedMessage<T>;
  });
  return out;
}

/** One message, signed (see signMessageMedia). */
export async function signOneMessageMedia<T extends MessageLike>(row: T, ttlSeconds: number): Promise<SignedMessage<T>> {
  const [signed] = await signMessageMedia([row], ttlSeconds);
  return signed;
}

/**
 * For moderation and admin screens that show a reported message: a 60-second
 * link for a privately stored photo, the value unchanged otherwise.
 */
export async function moderatorMediaContent(type: unknown, content: unknown): Promise<unknown> {
  const signed = await signOneMessageMedia({ type, content }, MODERATOR_PHOTO_LINK_SECONDS);
  return signed.content;
}
