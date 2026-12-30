/**
 * Feed banner slides (owner, 27 Dec 2026; DECISIONS 2026-12-27 "The feed banner becomes a video
 * slider the admin manages").
 *
 * GET  /api/banner-slides                — public: the active slides in order, at most MAX_ACTIVE.
 * GET  /api/banner-slides/admin          — admin: every slide, active or not.
 * POST /api/banner-slides/admin          — admin: add a slide.
 * PATCH /api/banner-slides/admin/:id     — admin: change a slide (titles, media, on/off).
 * DELETE /api/banner-slides/admin/:id    — admin: remove a slide.
 * PUT  /api/banner-slides/admin/order    — admin: { ids: [...] } in the new order.
 *
 * A `file` slide is an uploaded short MP4 (POST /api/upload, MAX_FILE_SIZE_MB) that plays silently
 * in the banner; a `youtube` slide is a YouTube link shown as a thumbnail until tapped. Media URLs
 * must be HTTPS or this API's own /uploads/ (local storage). Every change is written to audit_logs.
 *
 * Built-in slides (`builtin_key`, added by db/migrate143.js: the banner clip and the landing page's
 * eight videos) can be reordered, retitled and switched off, but keep their video and cannot be
 * removed (409 BUILT_IN).
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth, requireAdmin } from '../middleware/auth';
import * as apiError from '../lib/apiError';
import { auditActor, auditLog } from '../lib/auditLogger';
import { isUuid, uuidParams } from '../lib/uuidParams';

const router = Router();
uuidParams(router, ['id']);

/** At most this many slides are on at once (the feed loads only the shown one). */
const MAX_ACTIVE = 20;
/** A safety limit on saved slides, on or off. */
const MAX_SAVED = 200;
const TITLE_MAX = 80;
const VIDEO_ID = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/**
 * The 11-character video id of a YouTube link (watch, youtu.be, shorts, live, embed; with or without
 * https://), or null. Parsed with URL, not a regular expression over the whole link, so a long crafted
 * link cannot make it slow (CodeQL js/polynomial-redos on PR 548).
 */
function youtubeId(raw: unknown): string | null {
  const text = String(raw ?? '').trim();
  if (!text || text.length > 2048) return null;
  let url: URL;
  try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (url.hostname === 'youtu.be') id = first;
  else if (YOUTUBE_HOSTS.has(url.hostname)) {
    if (first === 'watch') id = url.searchParams.get('v');
    else if (first === 'shorts' || first === 'live' || first === 'embed') id = second;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** HTTPS, or this API's own local /uploads/ (development storage). */
function isMediaUrl(raw: unknown): boolean {
  if (typeof raw !== 'string' || raw.length > 2048) return false;
  const local = `${(process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '')}/uploads/`;
  if (raw.startsWith(local)) return true;
  try { return new URL(raw).protocol === 'https:'; } catch { return false; }
}

type Row = {
  id: string; kind: 'file' | 'youtube'; title_en: string; title_am: string; thumbnail_url: string | null;
  clip_url: string | null; video_url: string | null; youtube_url: string | null; position: number; active: boolean;
  builtin_key: string | null; captions_en: string | null; captions_am: string | null;
};

const COLUMNS = 'id, kind, title_en, title_am, thumbnail_url, clip_url, video_url, youtube_url, position, active, builtin_key, captions_en, captions_am';
/** Fields a built-in slide keeps: its video comes with the app. */
const MEDIA_FIELDS = ['kind', 'thumbnail_url', 'clip_url', 'video_url', 'youtube_url'] as const;

/** The public shape, which components/feed/BannerSlider.tsx reads. */
function publicSlide(r: Row) {
  const id = r.kind === 'youtube' ? youtubeId(r.youtube_url) : null;
  return {
    id: r.id,
    kind: r.kind,
    title: { en: r.title_en, am: r.title_am || r.title_en },
    thumbnail: r.thumbnail_url ?? (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''),
    ...(r.kind === 'file' ? { clip: r.clip_url, video: r.video_url ?? undefined } : { url: r.youtube_url }),
    ...(r.captions_en ? { captions: { en: r.captions_en, am: r.captions_am ?? undefined } } : {}),
    ...(r.builtin_key ? { builtIn: r.builtin_key } : {}),
  };
}

type Fields = Partial<{ kind: string; title_en: string; title_am: string; thumbnail_url: string | null; clip_url: string | null; video_url: string | null; youtube_url: string | null; active: boolean }>;

/** Checks and normalises the fields sent; `creating` requires the ones a new slide needs. */
function readFields(body: Record<string, unknown>, creating: boolean): { fields: Fields; errors: Array<{ field: string; message: string }> } {
  const errors: Array<{ field: string; message: string }> = [];
  const fields: Fields = {};
  if (creating || body.kind !== undefined) {
    if (body.kind !== 'file' && body.kind !== 'youtube') errors.push({ field: 'kind', message: 'Choose an uploaded video or a YouTube link.' });
    else fields.kind = body.kind;
  }
  if (creating || body.title_en !== undefined) {
    const v = typeof body.title_en === 'string' ? body.title_en.trim() : '';
    if (!v || v.length > TITLE_MAX) errors.push({ field: 'title_en', message: `Write an English title of 1 to ${TITLE_MAX} characters.` });
    else fields.title_en = v;
  }
  if (body.title_am !== undefined) {
    const v = typeof body.title_am === 'string' ? body.title_am.trim() : '';
    if (v.length > TITLE_MAX) errors.push({ field: 'title_am', message: `The Amharic title can be at most ${TITLE_MAX} characters.` });
    else fields.title_am = v;
  }
  for (const key of ['thumbnail_url', 'clip_url', 'video_url'] as const) {
    if (body[key] === undefined) continue;
    if (body[key] === null || body[key] === '') { fields[key] = null; continue; }
    if (!isMediaUrl(body[key])) errors.push({ field: key, message: 'Use a file uploaded here or an https:// link.' });
    else fields[key] = body[key] as string;
  }
  if (body.youtube_url !== undefined) {
    if (body.youtube_url === null || body.youtube_url === '') fields.youtube_url = null;
    else {
      const id = youtubeId(body.youtube_url);
      if (!id) errors.push({ field: 'youtube_url', message: 'Paste a YouTube video link (youtube.com/watch, youtu.be or shorts).' });
      else fields.youtube_url = `https://www.youtube.com/watch?v=${id}`;
    }
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') errors.push({ field: 'active', message: 'On or off.' });
    else fields.active = body.active;
  }
  return { fields, errors };
}

/** What the database constraints say, as a clear message before they fire. */
function sourceError(kind: string, f: Fields): { field: string; message: string } | null {
  if (kind === 'file' && !f.clip_url) return { field: 'clip_url', message: 'Upload the video.' };
  if (kind === 'file' && !f.thumbnail_url) return { field: 'thumbnail_url', message: 'Upload a thumbnail picture.' };
  if (kind === 'youtube' && !f.youtube_url) return { field: 'youtube_url', message: 'Paste the YouTube link.' };
  return null;
}

async function activeCount(exceptId?: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM banner_slides WHERE active ${exceptId ? 'AND id <> $1' : ''}`,
    exceptId ? [exceptId] : [],
  );
  return rows[0].n;
}

router.get('/', async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query<Row>(
      `SELECT ${COLUMNS} FROM banner_slides WHERE active ORDER BY position, created_at LIMIT $1`,
      [MAX_ACTIVE],
    );
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300').json({ slides: rows.map(publicSlide) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'banner slides list failed');
    apiError.serverError(res);
  }
});

router.use('/admin', requireAuth, requireAdmin);

router.get('/admin', async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query<Row>(`SELECT ${COLUMNS} FROM banner_slides ORDER BY position, created_at LIMIT $1`, [MAX_SAVED]);
    res.set('Cache-Control', 'private, no-store').json({ slides: rows, maxActive: MAX_ACTIVE });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'banner slides admin list failed');
    apiError.serverError(res);
  }
});

router.post('/admin', async (req: Request, res: Response) => {
  const { fields, errors } = readFields(req.body ?? {}, true);
  const missing = errors.length ? null : sourceError(fields.kind!, fields);
  if (errors.length || missing) { apiError.validationError(res, 'Check the slide.', missing ? [missing] : errors); return; }
  try {
    const { rows: count } = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM banner_slides');
    if (count[0].n >= MAX_SAVED) { apiError.validationError(res, `At most ${MAX_SAVED} slides can be saved.`, [{ field: 'kind', message: 'Remove a slide first.' }]); return; }
    const active = fields.active !== false && (await activeCount()) < MAX_ACTIVE;
    const { rows } = await pool.query<Row>(
      `INSERT INTO banner_slides (kind, title_en, title_am, thumbnail_url, clip_url, video_url, youtube_url, active, position, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT COALESCE(MAX(position), -1) + 1 FROM banner_slides),$9)
       RETURNING ${COLUMNS}`,
      [fields.kind, fields.title_en, fields.title_am ?? '', fields.thumbnail_url ?? null,
        fields.kind === 'file' ? fields.clip_url : null, fields.kind === 'file' ? fields.video_url ?? null : null,
        fields.kind === 'youtube' ? fields.youtube_url : null, active, req.user!.id],
    );
    await auditLog({ ...auditActor(req), action: 'banner_slide.create', entity_type: 'banner_slide', entity_id: rows[0].id, metadata: { kind: fields.kind, active } });
    res.status(201).json({ slide: rows[0], activeLimitReached: fields.active !== false && !active });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'banner slide create failed');
    apiError.serverError(res);
  }
});

router.put('/admin/order', async (req: Request, res: Response) => {
  const ids = (req.body ?? {}).ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_SAVED || !ids.every(isUuid) || new Set(ids).size !== ids.length) {
    { apiError.validationError(res, 'Send every slide id once, in the new order.', [{ field: 'ids', message: 'A list of slide ids.' }]); return; }
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query(
      `UPDATE banner_slides s SET position = o.ord - 1, updated_at = NOW()
       FROM unnest($1::uuid[]) WITH ORDINALITY AS o(id, ord) WHERE s.id = o.id`,
      [ids],
    );
    if (rowCount !== ids.length) { await client.query('ROLLBACK'); apiError.notFound(res, 'A slide in the list does not exist.'); return; }
    await client.query('COMMIT');
    await auditLog({ ...auditActor(req), action: 'banner_slide.reorder', entity_type: 'banner_slide', entity_id: null, metadata: { ids } });
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'banner slide reorder failed');
    apiError.serverError(res);
  } finally {
    client.release();
  }
});

router.patch('/admin/:id', async (req: Request, res: Response) => {
  const { fields, errors } = readFields(req.body ?? {}, false);
  if (errors.length) { apiError.validationError(res, 'Check the slide.', errors); return; }
  try {
    const { rows: found } = await pool.query<Row>(`SELECT ${COLUMNS} FROM banner_slides WHERE id = $1`, [req.params.id]);
    if (!found[0]) { apiError.notFound(res, 'Slide not found.'); return; }
    const changedMedia = MEDIA_FIELDS.filter((key) => fields[key] !== undefined);
    if (found[0].builtin_key && changedMedia.length) {
      apiError.validationError(res, 'A built-in slide keeps its video.', changedMedia.map((field) => ({ field, message: 'Built-in slides come with the app: switch it off and add your own instead.' })));
      return;
    }
    const next = { ...found[0], ...fields } as Row;
    const missing = sourceError(next.kind, next as Fields);
    if (missing) { apiError.validationError(res, 'Check the slide.', [missing]); return; }
    if (fields.active === true && !found[0].active && (await activeCount(found[0].id)) >= MAX_ACTIVE) {
      { apiError.validationError(res, `At most ${MAX_ACTIVE} slides can be on at once.`, [{ field: 'active', message: 'Switch another slide off first.' }]); return; }
    }
    const { rows } = await pool.query<Row>(
      `UPDATE banner_slides SET kind=$2, title_en=$3, title_am=$4, thumbnail_url=$5, clip_url=$6, video_url=$7, youtube_url=$8, active=$9, updated_at=NOW()
       WHERE id=$1 RETURNING ${COLUMNS}`,
      [found[0].id, next.kind, next.title_en, next.title_am, next.thumbnail_url,
        next.kind === 'file' ? next.clip_url : null, next.kind === 'file' ? next.video_url : null,
        next.kind === 'youtube' ? next.youtube_url : null, next.active],
    );
    await auditLog({ ...auditActor(req), action: 'banner_slide.update', entity_type: 'banner_slide', entity_id: found[0].id, metadata: { changed: Object.keys(fields) } });
    res.json({ slide: rows[0] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'banner slide update failed');
    apiError.serverError(res);
  }
});

router.delete('/admin/:id', async (req: Request, res: Response) => {
  try {
    const { rows: found } = await pool.query<{ builtin_key: string | null }>('SELECT builtin_key FROM banner_slides WHERE id = $1', [req.params.id]);
    if (!found[0]) { apiError.notFound(res, 'Slide not found.'); return; }
    if (found[0].builtin_key) {
      res.status(409).json({ error: 'Built-in slides cannot be removed. Switch it off instead.', code: 'BUILT_IN' });
      return;
    }
    const { rows } = await pool.query<{ id: string }>('DELETE FROM banner_slides WHERE id = $1 AND builtin_key IS NULL RETURNING id', [req.params.id]);
    if (!rows[0]) { apiError.notFound(res, 'Slide not found.'); return; }
    await auditLog({ ...auditActor(req), action: 'banner_slide.delete', entity_type: 'banner_slide', entity_id: rows[0].id });
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'banner slide delete failed');
    apiError.serverError(res);
  }
});

module.exports = router;
module.exports.youtubeId = youtubeId;
module.exports.isMediaUrl = isMediaUrl;
