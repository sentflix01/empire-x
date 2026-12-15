/**
 * Moves chat photos sent before private chat photos (DECISIONS.md 2026-12-09,
 * decision 5; NB-077) from public storage into private storage, rewrites the
 * messages to the private reference, then deletes the public copies.
 *
 *   cd backend
 *   npx tsx scripts/migrate-chat-photos.ts                 # dry run (default): counts only
 *   npx tsx scripts/migrate-chat-photos.ts --apply         # move the photos
 *   npx tsx scripts/migrate-chat-photos.ts --apply --limit=200
 *
 * Needs the same storage settings as the API (SUPABASE_URL, SUPABASE_STORAGE_KEY,
 * SUPABASE_BUCKET and a private PRIVATE_SUPABASE_BUCKET). Run it once per
 * environment, after PRIVATE_SUPABASE_BUCKET is set there, against that
 * environment's own database. Never run it from a laptop against production.
 *
 * Per public URL (a photo forwarded to several chats is one URL):
 *   download it from this app's own public storage only (local /uploads, the
 *   public Supabase bucket or R2; any other host is skipped, so the script never
 *   fetches arbitrary URLs) → check it is a photo → store it privately under
 *   messages/<chat>/<sender>/ of its first message → rewrite every message that
 *   still holds that URL → delete the public copy.
 * Safe to re-run: messages that already hold a private reference are not
 * selected. Never prints photo URLs or message text. Browsers and proxies may
 * still hold a cached copy of a deleted public photo until their cache expires.
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import pool, { closeAllPools } from '../db/pool';
import { privateFilesAvailable, storePrivateFile } from '../lib/privateFiles';
import { CHAT_PHOTO_MIME_TYPES, chatPhotoPrefix } from '../lib/chatMedia';
import { deletePublicUpload, getSupabaseProjectUrl, validateFileBytes } from '../middleware/upload';

const APPLY = process.argv.includes('--apply');
const LIMIT = (() => {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  const n = arg ? Number(arg.slice('--limit='.length)) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
})();
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif',
};

type Source = { kind: 'local'; file: string } | { kind: 'remote'; url: string };

/** Where this app stored a public upload, or null for anything else (skipped). */
export function ownPublicSource(url: string): Source | null {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  const clean = url.split(/[?#]/)[0];
  const apiBase = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
  if (clean.startsWith(`${apiBase}/uploads/`)) {
    const uploadDir = path.join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads');
    const parts = clean.slice(`${apiBase}/uploads/`.length).split('/').map(decodeURIComponent);
    if (parts.some((p) => p === '..' || p.includes(path.sep))) return null;
    const file = path.join(uploadDir, ...parts);
    return file.startsWith(uploadDir + path.sep) ? { kind: 'local', file } : null;
  }
  const projectUrl = getSupabaseProjectUrl('real');
  const bucket = process.env.SUPABASE_BUCKET?.trim();
  if (projectUrl && bucket && clean.startsWith(`${projectUrl}/storage/v1/object/public/${bucket}/`)) return { kind: 'remote', url: clean };
  const r2Public = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '');
  if (r2Public && clean.startsWith(`${r2Public}/`)) return { kind: 'remote', url: clean };
  return null;
}

async function download(source: Source): Promise<{ buffer: Buffer; mime: string }> {
  if (source.kind === 'local') {
    return { buffer: await fs.promises.readFile(source.file), mime: MIME_BY_EXT[path.extname(source.file).toLowerCase()] ?? 'application/octet-stream' };
  }
  const response = await fetch(source.url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`download failed [${response.status}]`);
  const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim()
    || MIME_BY_EXT[path.extname(source.url).toLowerCase()] || 'application/octet-stream';
  return { buffer: Buffer.from(await response.arrayBuffer()), mime };
}

async function main(): Promise<void> {
  if (APPLY && !privateFilesAvailable()) {
    throw new Error('Private storage is not configured — set PRIVATE_SUPABASE_BUCKET (a private bucket) before --apply');
  }
  const { rows } = await pool.query<{ id: string; conversation_id: string; sender_id: string | null; content: string }>(
    `SELECT id, conversation_id, sender_id, content FROM messages
      WHERE type = 'image' AND content ~* '^https?://'
      ORDER BY created_at ASC, id ASC`,
  );
  // One entry per public URL; the first message decides the private folder.
  const byUrl = new Map<string, typeof rows>();
  for (const row of rows) byUrl.set(row.content, [...(byUrl.get(row.content) ?? []), row]);

  const totals = { messages: rows.length, photos: byUrl.size, notOurStorage: 0, moved: 0, messagesRewritten: 0, publicCopiesDeleted: 0, failed: 0 };
  let done = 0;
  for (const [url, messages] of byUrl) {
    const source = ownPublicSource(url);
    if (!source) { totals.notOurStorage++; continue; }
    if (!APPLY) continue;
    if (LIMIT !== null && done >= LIMIT) break;
    done++;
    const first = messages[0];
    try {
      const { buffer, mime } = await download(source);
      if (!CHAT_PHOTO_MIME_TYPES.includes(mime)) throw new Error('stored file is not a supported photo type');
      const mismatch = await validateFileBytes(buffer.subarray(0, 64), mime);
      if (mismatch) throw new Error('stored file is not a recognised photo');
      const ref = await storePrivateFile(chatPhotoPrefix(first.conversation_id, first.sender_id ?? 'former-member'), buffer, mime);
      // Only messages that still hold this URL change (one could have been deleted meanwhile).
      const updated = await pool.query(
        `UPDATE messages SET content = $1 WHERE type = 'image' AND content = $2 AND id = ANY($3::uuid[])`,
        [ref, url, messages.map((m) => m.id)],
      );
      totals.moved++;
      totals.messagesRewritten += updated.rowCount ?? 0;
      // Keep the public copy if any message still points at it.
      const { rows: left } = await pool.query("SELECT 1 FROM messages WHERE type = 'image' AND content = $1 LIMIT 1", [url]);
      if (!left.length && await deletePublicUpload(url)) totals.publicCopiesDeleted++;
    } catch (err) {
      totals.failed++;
      console.error(`message ${first.id}: ${(err as Error).message}`);
    }
  }
  console.log(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', limit: LIMIT, ...totals }));
  if (!APPLY && totals.photos - totals.notOurStorage > 0) console.log('Run again with --apply to move these photos into private storage.');
}

if (require.main === module) {
  main()
    .catch((err) => { console.error((err as Error).message); process.exitCode = 1; })
    .finally(() => closeAllPools());
}
