/**
 * lib/tokenKeys.ts — a separate signing key for each kind of short-lived token
 * (audit NB-313). Every key is derived from JWT_SECRET with HKDF, so there is
 * nothing new to set up, and a token of one kind can never pass as another,
 * even if a type check is forgotten. Session tokens keep JWT_SECRET itself, so
 * nobody is signed out. These tokens live minutes: one made just before a
 * deploy fails once, and the person repeats that step.
 */
import crypto from 'crypto';

export type TokenPurpose = 'mfa' | 'step_up' | 'google_signup' | 'appeal';

export function tokenKey(purpose: TokenPurpose): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return Buffer.from(crypto.hkdfSync('sha256', secret, 'nodbusiness-token', purpose, 32)).toString('base64');
}
