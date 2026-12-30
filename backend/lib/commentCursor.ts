/**
 * lib/commentCursor.ts: paging for comments and story replies (QA pass 3, T-17 and T-20).
 *
 * The cursor is the `created_at` and `id` of the last item the client has. Dates reach the client in milliseconds,
 * while Postgres keeps microseconds, so both sides compare the date cut to milliseconds. The id settles ties. The
 * cursor still works after that item is deleted.
 */
import { isUuid } from './uuidParams';

export type CommentCursor = { at: Date; id: string };

/** The sort key of row `alias`, the same one the cursor holds. */
export const cursorKeySql = (alias: string): string => `date_trunc('milliseconds', ${alias}.created_at), ${alias}.id`;

/** `null`: no cursor sent. `undefined`: a malformed one (answer 400). */
export function readCursor(at: unknown, id: unknown): CommentCursor | null | undefined {
  if (at === undefined && id === undefined) return null;
  const date = typeof at === 'string' ? new Date(at) : null;
  if (!date || Number.isNaN(date.getTime()) || !isUuid(id)) return undefined;
  return { at: date, id };
}

export function readLimit(raw: unknown, max: number): number {
  const n = parseInt(String(raw ?? ''), 10);
  return Number.isNaN(n) ? max : Math.min(Math.max(n, 1), max);
}
