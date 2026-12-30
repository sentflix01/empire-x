/**
 * lib/fileUses.ts — who still uses an uploaded file (DECISIONS 2026-12-23).
 *
 * Account deletion keeps a file that other content still shows: another
 * person's post, website, business or product, a forwarded chat photo, or the
 * person's own post, story or message that is kept as evidence. The purge
 * already did this for posts and messages (lib/moderationRetention.ts).
 *
 * Call it after the account's own content was deleted: whatever posts,
 * stories and messages of theirs are left were kept on purpose. Their own
 * profile, website, business and product rows do not count as a use, unless a
 * report, removal or hold keeps that website or product. Group photos and the
 * photos of a return request belong to the group and the order.
 */
import pool from '../db/pool';
import { isPrivateRef } from './privateFiles';
import { uploadKey } from './uploadLedger';
import { retainedSql } from './moderationRetention';

/** Content: [table, owner column, column with one file, extra filter]. Rows of the owner count too. */
const CONTENT: Array<[string, string, string, string?]> = [
  ['posts', 'author_id', 'image_url'],
  ['stories', 'user_id', 'media_url'],
  ['messages', 'sender_id', 'content', "t.type IN ('image','file')"],
];

/** Websites and products of the owner that a case keeps. */
const keptAsEvidence = (table: string): string =>
  (table === 'showrooms' ? ` OR ${retainedSql('showroom', 't')}` : table === 'products' ? ` OR ${retainedSql('product', 't')}` : '');

/** Profile, shop and catalogue columns with one file. Rows of the owner do not count. */
const PHOTOS: Array<[string, string, string]> = [
  ['user_profiles', 'user_id', 'avatar_url'],
  ['user_profiles', 'user_id', 'cover_url'],
  ['user_profiles', 'user_id', 'business_logo_url'],
  ['user_profiles', 'user_id', 'business_cover_url'],
  ['businesses', 'owner_id', 'business_logo_url'],
  ['businesses', 'owner_id', 'business_cover_url'],
  ['showrooms', 'owner_id', 'cover_image'],
  ['showrooms', 'owner_id', 'logo_url'],
  ['events', 'organizer_id', 'cover_image'],
  ['courses', 'creator_id', 'cover_image'],
];

/** Text or JSON columns that hold several links. Rows of the owner do not count. */
const LINK_LISTS: Array<[string, string, string]> = [
  ['user_profiles', 'user_id', 'business_sections'],
  ['businesses', 'owner_id', 'business_sections'],
  ['showrooms', 'owner_id', 'sections'],
  ['products', 'seller_id', 'images'],
];

/** Photos on rows that belong to a business. */
const BUSINESS_PHOTOS: Array<[string, string]> = [['room_types', 'photo_url'], ['tours', 'photo_url']];

/** LIKE pattern that finds the text anywhere, with its own wildcards escaped. */
const contains = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
/** SQL: the stored link without query string or fragment, as uploadKey() makes it. */
const keySql = (column: string): string => `split_part(split_part(${column}, '?', 1), '#', 1)`;

/**
 * The references still used by content other than `ownerId`'s own profile,
 * shop and catalogue, each with one other account that uses it (null when only
 * kept evidence of `ownerId` does).
 */
export async function filesInUse(refs: string[], ownerId: string): Promise<Map<string, string | null>> {
  const used = new Map<string, string | null>();
  if (!refs.length) return used;
  const keys = refs.map((r) => (isPrivateRef(r) ? r : uploadKey(r)));
  const parts = [
    ...CONTENT.map(([table, owner, column, filter]) =>
      `SELECT f.ref, t.${owner} AS user_id FROM ${table} t JOIN files f ON f.key = ${keySql(`t.${column}`)}${filter ? ` WHERE ${filter}` : ''}`),
    ...PHOTOS.map(([table, owner, column]) =>
      `SELECT f.ref, t.${owner} FROM ${table} t JOIN files f ON f.key = ${keySql(`t.${column}`)} WHERE t.${owner} <> $4${keptAsEvidence(table)}`),
    ...LINK_LISTS.map(([table, owner, column]) =>
      `SELECT f.ref, t.${owner} FROM ${table} t JOIN files f ON t.${column}::text LIKE f.pattern WHERE t.${owner} <> $4${keptAsEvidence(table)}`),
    ...BUSINESS_PHOTOS.map(([table, column]) =>
      `SELECT f.ref, b.owner_id FROM ${table} t JOIN files f ON f.key = ${keySql(`t.${column}`)}
         JOIN businesses b ON b.id = t.business_id WHERE b.owner_id <> $4`),
    `SELECT f.ref, t.buyer_id FROM return_requests t JOIN files f ON t.images::text LIKE f.pattern`,
    `SELECT f.ref, m.user_id FROM conversations t JOIN files f ON f.key = ${keySql('t.avatar_url')}
       JOIN conversation_participants m ON m.conversation_id = t.id`,
    // Evidence of an active hold: nobody's to take over.
    `SELECT f.ref, NULL::uuid FROM evidence_holds t JOIN files f ON f.ref = ANY(t.file_refs)
      WHERE t.released_at IS NULL AND t.hold_until > NOW()`,
  ];
  const sql = `WITH files AS (SELECT * FROM unnest($1::text[], $2::text[], $3::text[]) AS u(ref, key, pattern))
     SELECT ref, MIN(user_id::text) FILTER (WHERE user_id <> $4::uuid) AS user_id
       FROM (${parts.join('\n UNION ALL ')}) uses GROUP BY ref`;
  // With tens of thousands of products, Postgres rates this long query as expensive and first compiles it (JIT):
  // over 2 seconds for a query that runs in about 0.03. On a slow machine that passes the 10-second statement
  // limit, and the photos of a deleted account are kept for a retry. SET LOCAL ends with the transaction, so it
  // is safe behind a connection pooler.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL jit = off');
    const { rows } = await client.query<{ ref: string; user_id: string | null }>(sql, [refs, keys, keys.map(contains), ownerId]);
    for (const r of rows) used.set(r.ref, r.user_id);
    return used;
  } finally {
    await client.query('ROLLBACK').catch(() => undefined); // read only: just ends the transaction
    client.release();
  }
}
