import { Router } from 'express';
import { scrubText } from '../lib/redact';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth, requireAdmin, optionalAuth } from '../middleware/auth';
import { captureError } from '../lib/errorCollector';
import logger from '../lib/logger';
import { uuidParams } from '../lib/uuidParams';
import { auditLog } from '../lib/auditLogger';

/** An audit entry for an admin change on the DevOps board (NB-056). */
function auditDevops(req: Request, action: string, entityType: string, entityId: string | null, metadata: Record<string, unknown> = {}): Promise<void> {
  return auditLog({
    actor_id: req.user?.id ?? null, actor_email: req.user?.email ?? null, action, entity_type: entityType, entity_id: entityId,
    metadata, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
  });
}

const router = Router();
uuidParams(router, ['id']);

// ── DevOps Items ──────────────────────────────────────────────────────────────

router.get('/', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT * FROM devops_items ORDER BY created_at DESC LIMIT 200');
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch DevOps items' }); }
});

// Board counts for the admin dashboard card (it called this route before it existed).
router.get('/stats', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`
      SELECT COUNT(*) FILTER (WHERE status='open')::int        AS open,
             COUNT(*) FILTER (WHERE status='in_progress')::int AS in_progress,
             COUNT(*) FILTER (WHERE status='blocked')::int     AS blocked,
             COUNT(*) FILTER (WHERE status='planned')::int     AS planned,
             COUNT(*) FILTER (WHERE status IN ('done','implemented'))::int AS done,
             COUNT(*) FILTER (WHERE kind='bug' AND status NOT IN ('done','implemented'))::int AS open_bugs,
             COUNT(*) FILTER (WHERE severity='urgent' AND status NOT IN ('done','implemented'))::int AS urgent
        FROM devops_items`);
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to fetch board stats' }); }
});

router.post('/', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { kind, title, description, severity, status, tags, assigned_to } = req.body as Record<string, unknown>;
  if (!kind || !title) { res.status(400).json({ error: 'kind and title are required' }); return; }
  try {
    const { rows } = await pool.query(
      `INSERT INTO devops_items (kind,title,description,severity,status,tags,assigned_to,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [kind, title, description ?? null, severity ?? 'attention', status ?? 'open', tags ?? null, assigned_to ?? null, req.user!.id],
    );
    await auditDevops(req, 'devops_item.create', 'devops_item', String(rows[0].id), { kind, severity: rows[0].severity, status: rows[0].status });
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to create DevOps item' }); }
});

// Admin-updatable columns for devops_items. Never build SET clauses from raw
// request keys — JSON body keys are attacker-controlled strings.
const DEVOPS_ITEM_FIELDS = new Set(['kind', 'title', 'description', 'severity', 'status', 'tags', 'assigned_to']);
// The devops_items CHECK constraints: a bad value is a 400, not a database error.
const DEVOPS_ITEM_VALUES = {
  kind: new Set(['bug', 'feature', 'task']),
  severity: new Set(['urgent', 'warning', 'attention', 'cross_check']),
  status: new Set(['open', 'in_progress', 'blocked', 'done', 'planned', 'implemented']),
};

router.put('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const fields = req.body as Record<string, unknown>;
    const keys = Object.keys(fields).filter((k) => DEVOPS_ITEM_FIELDS.has(k));
    if (!keys.length) { res.status(400).json({ error: 'No fields to update' }); return; }
    const values = keys.map((k) => fields[k]);
    const bad = (['kind', 'severity', 'status'] as const).find((k) => k in fields && !DEVOPS_ITEM_VALUES[k].has(String(fields[k])));
    if (bad) { res.status(400).json({ error: `Invalid ${bad}` }); return; }
    // The board's closed states (the table allows no 'resolved'), so resolved_at is set.
    const resolving = ['done', 'implemented'].includes(String((fields as { status?: unknown }).status));
    const sets = keys.map((k, i) => `${k}=$${i + 1}`).join(', ');
    // resolved_at must be part of the SQL string — String.concat() is a no-op
    // and previously left resolved_at permanently NULL.
    const { rows } = await pool.query(
      `UPDATE devops_items SET ${sets}${resolving ? ', resolved_at=NOW()' : ''},updated_at=NOW() WHERE id=$${keys.length + 1} RETURNING *`,
      [...values, req.params.id],
    );
    if (!rows.length) { res.status(404).json({ error: 'Item not found' }); return; }
    await auditDevops(req, 'devops_item.update', 'devops_item', String(req.params.id), { fields: keys });
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to update DevOps item' }); }
});

router.delete('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('DELETE FROM devops_items WHERE id=$1 RETURNING kind, title', [req.params.id]);
    if (rows.length) await auditDevops(req, 'devops_item.delete', 'devops_item', String(req.params.id), { kind: rows[0].kind, title: rows[0].title });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete DevOps item' }); }
});

// ── Error Events ──────────────────────────────────────────────────────────────

const ERROR_LEVELS = new Set(['critical', 'error', 'warn', 'info']);
const levelOf = (raw: unknown): string | null | undefined =>
  raw === undefined || raw === '' ? null : typeof raw === 'string' && ERROR_LEVELS.has(raw) ? raw : undefined;
const boundedInt = (raw: unknown, fallback: number, max: number): number => {
  const n = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};

router.get('/errors', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const q = req.query as Record<string, string | undefined>;
  const level = levelOf(q.level);
  if (level === undefined) { res.status(400).json({ error: 'Unknown level' }); return; }
  const since = q.since ? new Date(q.since) : null;
  if (since && Number.isNaN(since.getTime())) { res.status(400).json({ error: 'Invalid since' }); return; }
  try {
    const values: unknown[] = [q.resolved === 'true'];
    const conditions = ['e.resolved=$1'];
    if (level) { values.push(level); conditions.push(`e.level=$${values.length}`); }
    if (since) { values.push(since.toISOString()); conditions.push(`e.last_seen_at>$${values.length}`); }
    values.push(boundedInt(q.limit, 50, 200), boundedInt(q.offset, 0, 100000));
    const { rows } = await pool.query(
      `SELECT e.*, u.full_name AS resolved_by_name,
              d.title AS devops_item_title, d.status AS devops_item_status
         FROM error_events e
         LEFT JOIN users u ON u.id = e.resolved_by
         LEFT JOIN devops_items d ON d.id = e.devops_item_id
        WHERE ${conditions.join(' AND ')}
        ORDER BY e.last_seen_at DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch error events' }); }
});

// Counts for the console header (audit F-006: the console called this and it did not exist).
router.get('/errors/stats', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`
      SELECT COUNT(*)::int                                                           AS total,
             COUNT(*) FILTER (WHERE NOT resolved)::int                               AS unresolved,
             COUNT(*) FILTER (WHERE NOT resolved AND level='critical')::int          AS critical,
             COUNT(*) FILTER (WHERE NOT resolved AND level='error')::int             AS errors,
             COUNT(*) FILTER (WHERE NOT resolved AND level='warn')::int              AS warnings,
             COUNT(*) FILTER (WHERE last_seen_at > NOW() - INTERVAL '1 hour')::int   AS last_hour,
             COUNT(*) FILTER (WHERE last_seen_at > NOW() - INTERVAL '24 hours')::int AS last_24h,
             COUNT(*) FILTER (WHERE NOT resolved AND source='server')::int           AS server,
             COUNT(*) FILTER (WHERE NOT resolved AND source='route')::int            AS route,
             COUNT(*) FILTER (WHERE NOT resolved AND source='client')::int           AS client
        FROM error_events`);
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to fetch error stats' }); }
});

const resolveOne = async (req: Request, res: Response) => {
  const note = ((req.body ?? {}) as { note?: unknown }).note;
  if (note !== undefined && note !== null && (typeof note !== 'string' || note.length > 2000)) {
    res.status(400).json({ error: 'note must be text up to 2000 characters' }); return;
  }
  try {
    const { rows } = await pool.query(
      `UPDATE error_events SET resolved=TRUE,resolved_at=NOW(),resolved_by=$1,resolution_note=$2 WHERE id=$3 RETURNING id`,
      [req.user!.id, note ?? null, req.params.id],
    );
    if (!rows.length) { res.status(404).json({ error: 'Error event not found' }); return; }
    await auditDevops(req, 'error_event.resolve', 'error_event', String(req.params.id));
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to resolve error' }); }
};
// The console sends PATCH; PUT stays for existing callers.
router.patch('/errors/:id/resolve', requireAuth, requireAdmin, resolveOne);
router.put('/errors/:id/resolve', requireAuth, requireAdmin, resolveOne);

router.patch('/errors/resolve-all', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const level = levelOf(((req.body ?? {}) as { level?: unknown }).level);
  if (level === undefined) { res.status(400).json({ error: 'Unknown level' }); return; }
  try {
    const values: unknown[] = [req.user!.id];
    let where = 'NOT resolved';
    if (level) { values.push(level); where += ' AND level=$2'; }
    const { rowCount } = await pool.query(
      `UPDATE error_events SET resolved=TRUE,resolved_at=NOW(),resolved_by=$1,resolution_note='Bulk resolved' WHERE ${where}`,
      values,
    );
    await auditDevops(req, 'error_event.resolve_all', 'error_event', null, { level, resolved: rowCount ?? 0 });
    res.json({ resolved: rowCount ?? 0 });
  } catch { res.status(500).json({ error: 'Failed to resolve errors' }); }
});

// Turn an error into a bug ticket once; a second call returns the same ticket.
router.post('/errors/:id/to-ticket', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: [event] } = await db.query(
      `SELECT id, level, message, name, path, method, status_code, occurrence, devops_item_id
         FROM error_events WHERE id=$1 FOR UPDATE`,
      [req.params.id],
    );
    if (!event) { await db.query('ROLLBACK'); res.status(404).json({ error: 'Error event not found' }); return; }
    if (event.devops_item_id) {
      const { rows: [existing] } = await db.query('SELECT * FROM devops_items WHERE id=$1', [event.devops_item_id]);
      if (existing) { await db.query('COMMIT'); res.json({ ticket: existing, created: false }); return; }
    }
    const label = event.name ? `${event.name}: ${event.message}` : event.message;
    const title = `[Error] ${String(label).slice(0, 180)}`;
    const where = event.path ? `${event.method ?? ''} ${event.path}`.trim() : 'no request';
    const description = [
      `Level: ${event.level}`, `Where: ${where}`,
      event.status_code ? `Status: ${event.status_code}` : null,
      `Seen ${event.occurrence} time${event.occurrence === 1 ? '' : 's'}`,
      `Error event: ${event.id}`,
    ].filter(Boolean).join('\n');
    const severity = event.level === 'critical' ? 'urgent' : event.level === 'error' ? 'warning' : 'attention';
    const { rows: [ticket] } = await db.query(
      `INSERT INTO devops_items (kind,title,description,severity,status,tags,created_by)
       VALUES ('bug',$1,$2,$3,'open',ARRAY['error-event'],$4) RETURNING *`,
      [title, description, severity, req.user!.id],
    );
    await db.query('UPDATE error_events SET devops_item_id=$1 WHERE id=$2', [ticket.id, event.id]);
    await db.query('COMMIT');
    await auditDevops(req, 'error_event.to_ticket', 'error_event', String(event.id), { devops_item_id: ticket.id });
    res.status(201).json({ ticket, created: true });
  } catch {
    await db.query('ROLLBACK').catch(() => undefined);
    res.status(500).json({ error: 'Failed to create ticket' });
  } finally { db.release(); }
});

// Frontend error reporting (rate-limited in index.js, no auth required).
// Anyone can call this, so every field is bounded and a browser can never
// raise a 'critical' event (that level pages the on-call admin).
const CLIENT_REPORT_LEVELS = new Set(['error', 'warn', 'info']);
// Scrubbed of emails, phone numbers, tokens and URL secrets (audit NB-340):
// the browser scrubs too, but anyone can call this endpoint.
const text = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() ? scrubText(v.slice(0, max)) : null;

router.post('/errors/report', optionalAuth, async (req: Request, res: Response) => {
  res.status(202).json({ received: true });
  const body = (req.body ?? {}) as Record<string, unknown>;
  const message = text(body.message, 2000);
  if (!message) return;
  const level = typeof body.level === 'string' && CLIENT_REPORT_LEVELS.has(body.level)
    ? body.level as 'error' | 'warn' | 'info'
    : 'error';
  // The page the error happened on, not this endpoint. Only a same-site path
  // is kept; anything else is recorded as unknown.
  const rawPath = text(body.path, 500);
  const path = rawPath && rawPath.startsWith('/') && !rawPath.startsWith('//') ? rawPath.split(/[?#]/)[0] : null;
  const err = Object.assign(new Error(message), {
    name: text(body.name, 100) ?? 'ClientError',
    stack: text(body.stack, 5000) ?? undefined,
  });
  let context: Record<string, unknown> = {};
  if (typeof body.context === 'object' && body.context !== null && !Array.isArray(body.context)) {
    try { context = JSON.parse(scrubText(JSON.stringify(body.context))) as Record<string, unknown>; } catch { context = {}; }
  }
  captureError(err, {
    req: req as Request,
    level,
    source: 'client',
    path,
    method: null,
    context: JSON.stringify(context).length <= 8000 ? context : { truncated: true },
  }).catch(() => undefined);
});

// ── Version board ─────────────────────────────────────────────────────────────

// Admin-only: the release-status board is internal (audit F-023).
router.get('/versions', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`SELECT value FROM app_settings WHERE key='devops_version_statuses'`);
    res.json(rows[0]?.value ?? {});
  } catch { res.json({}); }
});

router.put('/versions', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    await pool.query(
      `INSERT INTO app_settings (key,value) VALUES ('devops_version_statuses',$1) ON CONFLICT (key) DO UPDATE SET value=$1,updated_at=NOW()`,
      [JSON.stringify(req.body)],
    );
    await auditDevops(req, 'devops_versions.replace', 'app_setting', 'devops_version_statuses', { versions: Object.keys((req.body ?? {}) as object).slice(0, 50) });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to update versions' }); }
});

// The console saves one version at a time (audit F-006).
const VERSION_KEY = /^v\d{1,2}(\.\d{1,2}){1,2}$/;
const VERSION_STATUSES = new Set(['not_started', 'in_progress', 'completed', 'paused']);
router.put('/versions/:version', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const version = String(req.params.version);
  const status = ((req.body ?? {}) as { status?: unknown }).status;
  if (!VERSION_KEY.test(version) || typeof status !== 'string' || !VERSION_STATUSES.has(status)) {
    res.status(400).json({ error: 'Invalid version or status' }); return;
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO app_settings (key,value) VALUES ('devops_version_statuses', jsonb_build_object($1::text, $2::text))
       ON CONFLICT (key) DO UPDATE
         SET value = COALESCE(app_settings.value, '{}'::jsonb) || jsonb_build_object($1::text, $2::text), updated_at = NOW()
       RETURNING value`,
      [version, status],
    );
    await auditDevops(req, 'devops_version.set', 'app_setting', 'devops_version_statuses', { version, status });
    res.json(rows[0].value);
  } catch { res.status(500).json({ error: 'Failed to update version' }); }
});

// ── Observability: health summary + telemetry (DevOps catches-everything) ────

import { assembleInputs, evaluate, dispatchAlerts } from '../lib/alerts';
import { typeCountsSince, recentEvents, recordEvent } from '../lib/telemetry';

router.get('/health-summary', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const inputs = await assembleInputs(pool);
    const alerts = evaluate(inputs);
    const critical = alerts.filter((a) => a.severity === 'SEV1');
    // SEV1 → Telegram page to the first admin, de-duplicated per alert key.
    // The 15-minute `alert-checks` job does the same without anyone opening
    // this page (audit NB-055); whichever runs first sends.
    await dispatchAlerts(pool, alerts).catch(() => undefined);
    res.json({
      status: critical.length ? 'critical' : alerts.some((a) => a.severity === 'SEV2') ? 'degraded' : 'healthy',
      generated_at: new Date().toISOString(),
      db: { totalCount: pool.totalCount, idleCount: pool.idleCount, waitingCount: pool.waitingCount },
      inputs,
      alerts,
    });
  } catch { res.status(500).json({ error: 'Failed to build health summary' }); }
});

router.get('/telemetry', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { type, hours = '24', limit = '100' } = req.query as Record<string, string>;
    const [counts, events] = await Promise.all([
      typeCountsSince(Math.min(parseInt(hours) || 24, 720)),
      recentEvents(type ?? null, Math.min(parseInt(limit) || 100, 500)),
    ]);
    res.json({ counts, events });
  } catch { res.status(500).json({ error: 'Failed to fetch telemetry' }); }
});

import { parseIntent, COPILOT_HELP, CopilotIntent } from '../lib/copilot';

// ── Ops Copilot: chat-driven operations (whitelisted intents only) ───────────

async function executeIntent(intent: CopilotIntent, req?: Request): Promise<{ reply: string; data?: unknown; action: string }> {
  switch (intent.intent) {
    case 'help':
      return { reply: COPILOT_HELP, action: 'help' };

    case 'health': {
      const inputs = await assembleInputs(pool);
      const alerts = evaluate(inputs);
      const status = alerts.some((a) => a.severity === 'SEV1') ? 'critical'
        : alerts.some((a) => a.severity === 'SEV2') ? 'degraded' : 'healthy';
      return {
        reply: `Status: **${status}** · errors/hr ${inputs.errorsLastHour} · payments 24h ${inputs.paymentAttempts24h} · redis ${inputs.redisConfigured ? 'up' : 'DOWN'}${alerts.length ? '\n\n⚠️ ' + alerts.map((a) => `${a.severity}: ${a.message}`).join('\n⚠️ ') : '\n✓ No alerts'}`,
        data: { inputs, alerts }, action: 'health',
      };
    }

    case 'errors': {
      const { rows } = await pool.query(
        `SELECT fingerprint, SUM(occurrence) total, MAX(message) msg, MAX(path) path
         FROM error_events WHERE resolved=false AND last_seen_at > NOW() - ($1 || ' hours')::interval
         GROUP BY fingerprint ORDER BY total DESC LIMIT 10`, [String(intent.hours)],
      );
      if (!rows.length) return { reply: `✓ No unresolved errors in the last ${intent.hours}h.`, action: 'errors' };
      return {
        reply: rows.map((r: any) => `\`${r.fingerprint.slice(0, 8)}\` ${r.total}x [${r.path ?? '-'}] ${String(r.msg).slice(0, 80)}`).join('\n') + `\n\nResolve with: \`/resolve <fingerprint>\``,
        data: rows, action: 'errors',
      };
    }

    case 'resolve': {
      const fp = intent.fingerprint;
      const { rows } = await pool.query(
        `UPDATE error_events SET resolved=true, resolved_at=NOW() WHERE (fingerprint=$1 OR fingerprint::text LIKE $2) AND resolved=false RETURNING id`,
        [fp, fp + '%'],
      );
      if (rows.length && req) await auditDevops(req, 'error_event.resolve_all', 'error_event', null, { fingerprint: fp, resolved: rows.length, via: 'copilot' });
      return rows.length
        ? { reply: `✅ Resolved ${rows.length} error event(s) matching \`${fp}\`.`, action: 'resolve' }
        : { reply: `No unresolved errors matching \`${fp}\`. Use \`/errors\` to list fingerprints.`, action: 'resolve' };
    }

    case 'flags': {
      const { getAllFlags } = await import('../lib/featureFlags');
      const flags = await getAllFlags();
      const lines = Object.entries(flags).map(([n, f]) => `${f.effective ? '🟢' : '⚪'} \`${n}\``);
      return { reply: lines.join('\n') || 'No flags registered.', data: flags, action: 'flags' };
    }

    case 'flag_set': {
      const { setFlag } = await import('../lib/featureFlags');
      const ok = await setFlag(intent.flag, intent.enabled).catch(() => null);
      if (ok && req?.user) {
        const { auditLog } = await import('../lib/auditLogger');
        await auditLog({
          actor_id: req.user.id, actor_email: req.user.email ?? null, action: 'feature_flag.set', entity_type: 'feature_flag',
          metadata: { flag: intent.flag, enabled: intent.enabled, via: 'copilot' }, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
        });
      }
      return ok
        ? { reply: `✅ Flag \`${intent.flag}\` → **${intent.enabled ? 'ON' : 'OFF'}** (kept until changed; every server within a minute).`, action: 'flag_set' }
        : ok === false
          ? { reply: `⚠️ No flag named \`${intent.flag}\`. Use \`/flags\` to list them.`, action: 'flag_set' }
          : { reply: `⚠️ Could not save \`${intent.flag}\` — the database did not answer. Try again, or set \`FF_${intent.flag.toUpperCase()}=false\` (redeploy).`, action: 'flag_set' };
    }

    case 'telemetry': {
      const counts = await typeCountsSince(24);
      const filtered = intent.type ? counts.filter((c) => c.type.includes(intent.type!)) : counts;
      if (!filtered.length) return { reply: 'No telemetry events in the last 24h.', action: 'telemetry' };
      return {
        reply: filtered.slice(0, 15).map((c) => `\`${c.type}\` × ${c.count}${Number(c.errors) ? ` (⚠${c.errors} err)` : ''}`).join('\n'),
        data: filtered, action: 'telemetry',
      };
    }

    case 'backup': {
      const { runBackup } = require('../scripts/backup-database') as { runBackup: () => Promise<unknown> };
      runBackup().catch(() => undefined);
      return { reply: '🗄️ Backup started — I will record the outcome in telemetry. Check `/telemetry backup` in a minute.', action: 'backup' };
    }

    case 'items': {
      const { rows } = await pool.query(
        `SELECT id,kind,status,severity,title FROM devops_items ${intent.open ? "WHERE status IN ('open','in_progress','blocked','planned')" : ''} ORDER BY created_at DESC LIMIT 20`,
      );
      if (!rows.length) return { reply: 'Board is clear. 🎉', action: 'items' };
      return { reply: rows.map((r: any) => `\`${r.id.slice(0, 8)}\` [${r.status}/${r.kind}] ${r.title}`).join('\n'), data: rows, action: 'items' };
    }

    case 'add_item': {
      const { rows } = await pool.query(
        `INSERT INTO devops_items (kind,title,description,status) VALUES ($1,$2,$3,'open') RETURNING id`,
        [intent.kind, intent.title.slice(0, 200), intent.description || null],
      );
      if (req) await auditDevops(req, 'devops_item.create', 'devops_item', String(rows[0].id), { kind: intent.kind, via: 'copilot' });
      return { reply: `✅ ${intent.kind} added to the board: **${intent.title}** (\`${rows[0].id.slice(0, 8)}\`)`, data: rows[0], action: 'add_item' };
    }

    case 'unknown': {
      return { reply: 'Unrecognised command.', action: 'unknown' };
    }

    case 'doctor': {
      const q = intent.query;
      const { rows } = await pool.query(
        `SELECT id FROM showrooms WHERE id::text=$1 OR title ILIKE $2 ORDER BY created_at DESC LIMIT 1`,
        [q, '%' + q + '%'],
      );
      if (!rows.length) return { reply: `No showroom matching "${q}". Use the id or (part of) the title.`, action: 'doctor' };
      const { runDoctor } = await import('../lib/showroomDoctor');
      const result = await runDoctor(pool, String(rows[0].id));
      if (!result) return { reply: 'Showroom not found.', action: 'doctor' };
      const { report } = result;
      const top = report.findings.slice(0, 8).map((f) => `- [${f.severity}] ${f.message}`).join('\n');
      return {
        reply: `🏥 **${String(result.showroom.title ?? result.showroom.id)}** (${report.sector}) — Score ${report.score}/100` +
          ` (completeness ${report.grades.completeness}, health ${report.grades.health}, freshness ${report.grades.freshness})` +
          (top ? '\n\n' + top : '\n✓ No issues found.'),
        data: report, action: 'doctor',
      };
    }

    case 'done_item': {
      const { rows } = await pool.query(
        `UPDATE devops_items SET status='done', resolved_at=NOW(), updated_at=NOW()
         WHERE status <> 'done' AND (title ILIKE $1 OR id::text LIKE $2) RETURNING id, title`,
        ['%' + intent.query + '%', intent.query + '%'],
      );
      if (rows.length && req) await auditDevops(req, 'devops_item.done', 'devops_item', null, { ids: rows.map((r: { id: string }) => r.id), via: 'copilot' });
      return rows.length
        ? { reply: `✅ Closed ${rows.length} item(s):\n` + rows.map((r: any) => `- ${r.title}`).join('\n'), action: 'done_item' }
        : { reply: `No open items matching \`${intent.query}\`. Use \`/items\` to list.`, action: 'done_item' };
    }
  }
}

router.post('/copilot', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { message } = req.body as { message?: string };
  if (!message || typeof message !== 'string') { res.status(422).json({ error: 'message is required' }); return; }
  const intent = parseIntent(message);
  if (intent.intent === 'unknown') {
    res.json({
      reply: "I didn't recognise that command.\n\n" + COPILOT_HELP,
      action: 'unknown',
    });
    return;
  }
  try {
    const result = await executeIntent(intent, req);
    recordEvent('copilot_command', { intent: intent.intent, message: message.slice(0, 200) });
    res.json(result);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'copilot: execution failed');
    res.status(500).json({ reply: `Execution failed: ${(err as Error).message.slice(0, 200)}`, action: intent.intent });
  }
});

// ── Scorecard: live readiness grades (admin) ─────────────────────────────────

router.get('/scorecard', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { buildScorecard } = await import('../lib/scorecard');
    res.json(await buildScorecard(pool));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'scorecard failed');
    res.status(500).json({ error: 'Failed to build scorecard' });
  }
});

module.exports = router;
