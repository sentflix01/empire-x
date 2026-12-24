/**
 * services/messageSearch.ts — full-text search in a person's own chats (NB-051;
 * moved from routes/messages.ts). Uses the same visibility as the message list:
 * nothing the person deleted for themselves or cleared (NB-549). The caller
 * checks membership when one conversation is named.
 */
import pool from '../db/pool';
import { visibleToSql } from '../lib/messaging';

export interface MessageSearch { userId: string; query: string; conversationId?: string; limit: number; offset: number }

/** "hot coff" becomes "hot & coff:*"; an empty string when nothing searchable is left. */
export function prefixQuery(text: string): string {
  const words = text.replace(/[&|!():*]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return words.length ? `${words.join(' & ')}:*` : '';
}

async function run(search: MessageSearch, tsquery: string): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const params: unknown[] = [search.userId, `%${search.query}%`];
  const param = (value: unknown) => `$${params.push(value)}`;
  const match = tsquery
    ? `(m.search_vector @@ to_tsquery('simple', ${param(tsquery)}) OR m.content ILIKE $2)`
    : 'm.content ILIKE $2';
  const where = `m.removed_at IS NULL AND ${visibleToSql('$1')} AND ${match}
              ${search.conversationId ? `AND m.conversation_id = ${param(search.conversationId)}` : ''}`;
  const from = `FROM messages m
             JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id AND cp.user_id = $1`;
  const { rows: [count] } = await pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total ${from} WHERE ${where}`, [...params]);
  const { rows } = await pool.query<Record<string, unknown>>(
    `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.type, m.created_at, c.name AS conversation_name
       ${from}
       LEFT JOIN conversations c ON c.id = m.conversation_id
      WHERE ${where}
      ORDER BY m.created_at DESC
      LIMIT ${param(search.limit)} OFFSET ${param(search.offset)}`,
    params,
  );
  return { rows, total: count?.total ?? 0 };
}

/** One page of matches, newest first, and how many there are in all. */
export async function searchMessages(search: MessageSearch): Promise<{ rows: Record<string, unknown>[]; total: number }> {
  const tsquery = prefixQuery(search.query);
  if (tsquery) {
    // Text such as "it's" can still be an invalid tsquery: fall back to a plain match.
    try { return await run(search, tsquery); } catch { /* plain match below */ }
  }
  return run(search, '');
}
