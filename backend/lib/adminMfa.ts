/**
 * Whether admins must use two-factor sign-in (audit F-017). On by default in
 * production; ADMIN_MFA_REQUIRED=true|false overrides it anywhere.
 */
export function adminMfaRequired(): boolean {
  const v = process.env.ADMIN_MFA_REQUIRED;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return process.env.NODE_ENV === 'production';
}

/**
 * True when this user may use admin powers: an admin who, where the rule above
 * is on, has two-factor sign-in turned on. The same rule as requireAdmin, for
 * routes where an admin gets past an owner check (audit NB-505, NB-574).
 */
export function isAdminWithMfa(user: { role?: string | null; mfa_enabled?: boolean | null } | null | undefined): boolean {
  return !!user && user.role === 'admin' && (!adminMfaRequired() || !!user.mfa_enabled);
}
