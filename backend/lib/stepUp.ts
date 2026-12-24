/**
 * lib/stepUp.ts — "Confirm it's you" before money moves (audit NB-315, NB-575).
 *
 * A signed-in session alone is not enough to withdraw wallet money or to
 * change where buyers send payment: a stolen or left-open session could
 * redirect a seller's income. The person confirms again (POST
 * /api/auth/step-up, routes/auth.ts) with the strongest factor they have:
 *   - an authenticator or recovery code when two-step sign-in is on;
 *   - otherwise their password;
 *   - otherwise (Google-only accounts) a code emailed to them.
 * The answer is a step-up token, valid 10 minutes for this account only. The
 * app sends it in the X-Step-Up-Token header; requireStepUp checks it.
 *
 * GitHub "sudo mode", banks and marketplaces (payout changes) work the same
 * way; OWASP ASVS 5.0 V6.4 / V7 (re-authentication for sensitive actions).
 */
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { tokenKey } from './tokenKeys';

export const STEP_UP_TTL_SECONDS = 10 * 60;
const STEP_UP_TYPE = 'step_up';
const STEP_UP_AUDIENCE = 'nodbusiness-step-up';
export const STEP_UP_HEADER = 'x-step-up-token';

export type StepUpMethod = 'totp' | 'password' | 'email_code';

export function signStepUpToken(userId: string, method: StepUpMethod): string {
  return jwt.sign({ sub: userId, type: STEP_UP_TYPE, method }, tokenKey('step_up'), {
    expiresIn: STEP_UP_TTL_SECONDS, audience: STEP_UP_AUDIENCE, jwtid: crypto.randomUUID(),
  });
}

/** True when the token is a live step-up token for this user. */
export function stepUpValid(token: unknown, userId: string): boolean {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const payload = jwt.verify(token, tokenKey('step_up'), { audience: STEP_UP_AUDIENCE }) as jwt.JwtPayload;
    return payload.type === STEP_UP_TYPE && payload.sub === userId;
  } catch {
    return false;
  }
}

/**
 * Runs after requireAuth. Answers 403 STEP_UP_REQUIRED unless the request
 * carries a live step-up token for the signed-in person. Demo accounts hold
 * no real money and are let through.
 */
export function requireStepUp(req: Request, res: Response, next: NextFunction): void {
  const user = req.user;
  if (!user) { res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' }); return; }
  if (user.is_demo || req.demoSession) { next(); return; }
  if (stepUpValid(req.get(STEP_UP_HEADER), user.id)) { next(); return; }
  res.status(403).json({ error: 'Confirm it is you to continue.', code: 'STEP_UP_REQUIRED' });
}
