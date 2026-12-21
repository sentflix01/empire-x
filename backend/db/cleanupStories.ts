/**
 * cleanupStories.ts
 * Deletes expired stories from the DB and schedules itself every hour.
 * Called once from index.ts on server start.
 */
import pool from './pool';
import { deleteStoredFiles } from '../lib/storedFiles';
import { storyKeptSql } from '../lib/moderationRetention';
import { runExclusive } from '../lib/jobLease';
import logger from '../lib/logger';

function isNeonQuotaError(err: unknown): boolean {
  if (!err) return false;
  const message = String((err as Error)?.message ?? err).toLowerCase();
  const detail = String((err as { detail?: unknown })?.detail ?? '').toLowerCase();
  const code = String((err as { code?: unknown })?.code ?? '').toLowerCase();
  return (
    message.includes('compute time quota') ||
    message.includes('account or project has exceeded') ||
    detail.includes('compute time quota') ||
    (code.includes('57014') && message.includes('quota')) ||
    (message.includes('quota') && message.includes('neon'))
  );
}

export async function deleteExpiredStories(): Promise<void> {
  try {
    const { rows } = await pool.query(
      "SELECT 1 FROM information_schema.tables WHERE table_name = 'stories'"
    );
    if (rows.length === 0) {
      // Stories table doesn't exist yet — skip cleanup silently.
      return;
    }

    // The photo or video goes with the row (audit NB-305): before, only the
    // row was deleted, and the file stayed in public storage with nothing left
    // pointing at it, so not even account deletion could find it. Files are
    // deleted only when the ledger says the story's author uploaded them
    // (lib/storedFiles.ts). A story that was reported, removed, held or
    // decided on stays (hidden from everyone) until moderators and any appeal
    // are done with it (audit NB-116).
    const { rows: expired } = await pool.query<{ user_id: string; media_url: string | null }>(
      `DELETE FROM stories s WHERE s.expires_at <= NOW() AND NOT ${storyKeptSql('s')}
       RETURNING s.user_id, s.media_url`,
    );
    if (expired.length > 0) {
      console.log(`[stories] Cleaned up ${expired.length} expired story/stories`);
      const owners = new Map<string, string | null>();
      for (const row of expired) if (row.media_url) owners.set(row.media_url, row.user_id);
      const report = await deleteStoredFiles([...owners.keys()], { owners });
      if (report.failed) logger.warn({ failed: report.failed }, 'Some expired story files could not be deleted');
    }
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException & { code?: string }).code === '42P01') {
      // relation "stories" does not exist — skip cleanup silently.
      return;
    }
    if (isNeonQuotaError(err)) {
      console.warn('[stories] Cleanup skipped: Neon compute quota exhausted');
      return;
    }
    console.error('[stories] Cleanup error:', (err as Error).message);
  }
}

export function startStoriesCleanup(): void {
  // Run on startup, then every hour, on one instance at a time (audit NB-081).
  const tick = () => { void runExclusive('stories-cleanup', 30 * 60, deleteExpiredStories); };
  tick();
  setInterval(tick, 60 * 60 * 1000);
}
