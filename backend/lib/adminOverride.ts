/**
 * lib/adminOverride.ts — an audit entry each time an admin uses admin powers
 * on someone else's data (audit NB-505).
 *
 * Routes let an admin past an owner check ("you are not the owner and not an
 * admin: 403"); the admin is an admin with two-factor sign-in where that rule
 * is on (lib/adminMfa.ts isAdminWithMfa, the same rule as requireAdmin). Call
 * recordAdminOverride right after such a check: when the caller is not one of
 * the owners and passed as an admin, it writes `admin.override` to audit_logs
 * with the route, the method and the owners. Owners acting on their own data
 * write nothing. Never throws and never delays the request.
 */
import type { Request } from 'express';
import { auditLog } from './auditLogger';
import { isAdminWithMfa } from './adminMfa';

export function recordAdminOverride(req: Request, owners: unknown | unknown[]): void {
  const me = req.user;
  if (!me || !isAdminWithMfa(me)) return;
  const ownerIds = (Array.isArray(owners) ? owners : [owners])
    .filter((o) => o !== null && o !== undefined && o !== '').map(String);
  if (ownerIds.includes(me.id)) return;
  const route = `${req.baseUrl ?? ''}${(req.route as { path?: string } | undefined)?.path ?? ''}`;
  const firstParam = Object.values(req.params ?? {})[0];
  void auditLog({
    actor_id: me.id,
    action: 'admin.override',
    entity_type: route || 'unknown',
    entity_id: typeof firstParam === 'string' ? firstParam : null,
    metadata: { method: req.method, owner_ids: ownerIds },
    ip_address: req.ip ?? null,
  });
}
