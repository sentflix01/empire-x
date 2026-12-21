/**
 * db/migrationSafety.cjs — migrations that do not stall the live app (audit NB-307).
 *
 * A schema change (ALTER TABLE, CREATE INDEX without CONCURRENTLY) needs a
 * strong lock. If a long query holds the table, the migration waits, and every
 * normal query queues behind the waiting migration: the app freezes until the
 * long query ends. Two rules prevent that:
 *
 *  1. lock_timeout. The migration runner (`migrate-all.js`) sets it on every
 *     connection it gives a migration (MIGRATION_LOCK_TIMEOUT, default 5s). A
 *     migration that cannot get its lock within that time fails instead of
 *     queueing the app behind it; nothing is recorded, so the next deploy (or
 *     a re-run) tries again.
 *  2. Indexes on existing tables are built CONCURRENTLY with
 *     createIndexConcurrently(): writes continue during the build. It cannot run
 *     inside a transaction, and an interrupted build leaves an INVALID index,
 *     which this helper drops and builds again. Its own wait (for older
 *     transactions to finish) blocks nobody, so it runs without lock_timeout.
 *
 * New migrations follow the expand/contract rule in docs/backend/DATABASE.md
 * (add first, switch the code, remove later). `test/db/migrationSafety.db.test.js`
 * checks new migration files for index builds without this helper.
 */
const DEFAULT_LOCK_TIMEOUT = '5s';
const SAFE_NAME = /^[a-z_][a-z0-9_]*$/;

/** The lock timeout for migrations: MIGRATION_LOCK_TIMEOUT if valid (e.g. 500ms, 5s, 0 to turn it off), else 5s. */
function migrationLockTimeout(env = process.env) {
  const raw = String(env.MIGRATION_LOCK_TIMEOUT ?? '').trim();
  return /^\d+(ms|s)?$/.test(raw) ? raw : DEFAULT_LOCK_TIMEOUT;
}

/** Sets lock_timeout on every new connection of `pool` (queued before any other query of that client). */
function applyLockTimeout(pool, timeout = migrationLockTimeout()) {
  pool.on('connect', (client) => {
    client.query(`SET lock_timeout = '${timeout}'`).catch(() => undefined);
  });
  return pool;
}

/**
 * CREATE INDEX CONCURRENTLY IF NOT EXISTS, outside any transaction, dropping and
 * rebuilding an INVALID index left by an interrupted run. `definition` is the
 * part after the table name, e.g. "(user_id, created_at DESC) WHERE type = 'like'".
 */
async function createIndexConcurrently(pool, name, table, definition) {
  if (!SAFE_NAME.test(name) || !SAFE_NAME.test(table)) throw new Error(`Unsafe index or table name: ${name} ON ${table}`);
  const client = await pool.connect();
  try {
    await client.query("SET lock_timeout = '0'");
    const { rows: [existing] } = await client.query(
      `SELECT i.indisvalid AS valid FROM pg_class c JOIN pg_index i ON i.indexrelid = c.oid
        WHERE c.relname = $1 AND c.relkind = 'i'`,
      [name],
    );
    if (existing && existing.valid) return 'exists';
    if (existing) await client.query(`DROP INDEX CONCURRENTLY IF EXISTS ${name}`);
    await client.query(`CREATE INDEX CONCURRENTLY IF NOT EXISTS ${name} ON ${table} ${definition}`);
    return existing ? 'rebuilt' : 'created';
  } finally {
    client.release();
  }
}

module.exports = { DEFAULT_LOCK_TIMEOUT, migrationLockTimeout, applyLockTimeout, createIndexConcurrently };
