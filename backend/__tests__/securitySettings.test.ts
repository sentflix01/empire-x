/** NB-313, NB-449: separate keys per token kind; weak and test settings are named, never their values. */
import jwt from 'jsonwebtoken';
import { securitySettings, securityWarnings } from '../lib/securitySettings';
import { signStepUpToken, stepUpValid } from '../lib/stepUp';
import { readAppealToken } from '../lib/appeals';
import { tokenKey } from '../lib/tokenKeys';

const good = { JWT_SECRET: 'x'.repeat(40), MFA_ENCRYPTION_KEY: 'y'.repeat(40), CHAPA_SECRET_KEY: 'CHASECK-live', STRIPE_SECRET_KEY: 'sk_live_a' };

it('names test payment keys, a missing MFA key and a short secret', () => {
  expect(securityWarnings(good)).toEqual([]);
  expect(securitySettings(good).payments).toBe('live keys');
  const bad = { JWT_SECRET: 'short-value', CHAPA_SECRET_KEY: 'CHASECK_TEST-secretpart', STRIPE_SECRET_KEY: 'sk_test_secret-part' };
  expect(securityWarnings(bad)).toHaveLength(3);
  expect(securitySettings(bad)).toEqual({ mfa_key: 'not set (uses JWT_SECRET)', jwt_secret: 'too short', payments: 'test keys: Chapa, Stripe' });
  expect(JSON.stringify([securityWarnings(bad), securitySettings(bad)])).not.toMatch(/secret-?part|short-value/);
});

it('gives each kind of token its own key', () => {
  const kinds = ['mfa', 'step_up', 'google_signup', 'appeal'] as const;
  expect(new Set([...kinds.map(tokenKey), process.env.JWT_SECRET]).size).toBe(5);
  expect(stepUpValid(signStepUpToken('u1', 'password'), 'u1')).toBe(true);
  // The right claims signed with the session key or another kind's key are refused.
  for (const key of [process.env.JWT_SECRET as string, tokenKey('mfa')]) {
    expect(stepUpValid(jwt.sign({ sub: 'u1', type: 'step_up' }, key, { audience: 'nodbusiness-step-up' }), 'u1')).toBe(false);
    expect(readAppealToken(jwt.sign({ sub: 'u1', type: 'appeal', scope: 'appeals' }, key))).toBeNull();
  }
});
