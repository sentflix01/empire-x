/**
 * Website history (DECISIONS 2026-12-22, Step 14; flag website_history).
 *
 * When an update replaces the content of a published website, the version it
 * replaces is kept, the last KEPT_VERSIONS per site. The copy and the update
 * are one transaction, and the row is locked first, so two updates at once
 * each keep the version they really replaced.
 *
 * Nothing here publishes: Studio opens a version as unsaved changes, and the
 * owner's Update goes through every normal publishing check.
 */
import pool from '../db/pool';
import { sanitizeColumn } from '../utils/crud';

const { RETIRED_SECTIONS } = require('./builderSectionRequirements') as { RETIRED_SECTIONS: ReadonlySet<string> };

export const KEPT_VERSIONS = 10;

/** What a version holds. The address, counters and moderation columns are never copied. */
const CONTENT = ['title', 'description', 'category', 'template', 'sections', 'theme_color', 'cover_image', 'logo_url'] as const;
type Content = Record<(typeof CONTENT)[number], string | null>;
type SiteRow = Content & { owner_id: string; status: string };

export interface VersionSummary { id: string; title: string; replaced_at: string }
export type Version = Content & { id: string; replaced_at: string };

const same = (a: Content, b: Content) => CONTENT.every((k) => (a[k] ?? '') === (b[k] ?? ''));

/**
 * Updates a website like updateRecord, first keeping the published version it
 * replaces. A version is kept when a published site's content changes or it is
 * unpublished (later draft edits would overwrite it), unless the newest kept
 * version is already the same.
 */
export async function updateShowroomKeepingHistory(id: string, updates: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const keys = Object.keys(updates).filter((k) => updates[k] !== undefined && k !== 'id' && k !== 'created_at');
  if (!keys.length) throw new Error('No data to update');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [before] } = await client.query<SiteRow>(
      `SELECT owner_id, status, ${CONTENT.join(', ')} FROM showrooms WHERE id = $1 FOR UPDATE`, [id]);
    if (!before) { await client.query('ROLLBACK'); return null; }

    const sets = keys.map((k, i) => `${sanitizeColumn(k)} = $${i + 1}`).join(', ');
    const { rows: [after] } = await client.query<SiteRow & Record<string, unknown>>(
      `UPDATE showrooms SET ${sets}, updated_at = NOW() WHERE id = $${keys.length + 1} RETURNING *`,
      [...keys.map((k) => updates[k]), id]);

    if (before.status === 'published' && (after.status !== 'published' || !same(before, after))) {
      const { rows: [newest] } = await client.query<Content>(
        `SELECT ${CONTENT.join(', ')} FROM showroom_versions WHERE showroom_id = $1 ORDER BY replaced_at DESC, id DESC LIMIT 1`, [id]);
      if (!newest || !same(newest, before)) {
        await client.query(
          `INSERT INTO showroom_versions (showroom_id, owner_id, ${CONTENT.join(', ')})
           VALUES ($1, $2, ${CONTENT.map((_, i) => `$${i + 3}`).join(', ')})`,
          [id, before.owner_id, ...CONTENT.map((k) => before[k])]);
        await client.query(
          `DELETE FROM showroom_versions WHERE showroom_id = $1 AND id NOT IN (
             SELECT id FROM showroom_versions WHERE showroom_id = $1 ORDER BY replaced_at DESC, id DESC LIMIT $2)`,
          [id, KEPT_VERSIONS]);
      }
    }
    await client.query('COMMIT');
    return after;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Deletes one kept version of this site for good; false when there was none. */
export async function deleteVersion(showroomId: string, versionId: string): Promise<boolean> {
  const { rowCount } = await pool.query('DELETE FROM showroom_versions WHERE id = $1 AND showroom_id = $2', [versionId, showroomId]);
  return Boolean(rowCount);
}

/**
 * The version's sections without types retired since. Nothing else is checked
 * here: a version that breaks a rule made later still opens whole, and Update
 * then says what to change (lib/showroomInput.ts).
 */
function currentSections(sections: string | null): unknown[] {
  let list: unknown;
  try { list = JSON.parse(sections ?? '[]'); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.filter((s) => !(s && typeof s === 'object' && RETIRED_SECTIONS.has(String((s as Record<string, unknown>).type ?? (s as Record<string, unknown>).key))));
}

/** The kept versions of a site, newest first, without their content. */
export async function listVersions(showroomId: string): Promise<VersionSummary[]> {
  const { rows } = await pool.query<VersionSummary>(
    `SELECT id, title, replaced_at FROM showroom_versions
      WHERE showroom_id = $1 ORDER BY replaced_at DESC, id DESC LIMIT $2`, [showroomId, KEPT_VERSIONS]);
  return rows;
}

/** One version of this site, with its content; null when it is not this site's or was dropped. */
export async function getVersion(showroomId: string, versionId: string): Promise<Version | null> {
  const { rows: [v] } = await pool.query<Version>(
    `SELECT id, replaced_at, ${CONTENT.join(', ')} FROM showroom_versions WHERE id = $1 AND showroom_id = $2`, [versionId, showroomId]);
  return v ? { ...v, sections: JSON.stringify(currentSections(v.sections)) } : null;
}
