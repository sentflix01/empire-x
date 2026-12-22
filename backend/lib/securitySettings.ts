/**
 * lib/securitySettings.ts — settings that work but should be fixed before real
 * customers (audit NB-313, NB-449). They are logged at every production start
 * and shown to admins in System Health. They do not stop the server: that would
 * block a deploy, and test payment keys are intended until launch
 * (docs/backend/SUBSCRIPTIONS.md, "Test period").
 */
export interface SettingState { mfa_key: string; jwt_secret: string; payments: string }

export function securitySettings(env: NodeJS.ProcessEnv = process.env): SettingState {
  const chapa = (env.CHAPA_SECRET_KEY ?? '').trim();
  const stripe = (env.STRIPE_SECRET_KEY ?? '').trim();
  const test = [
    chapa === 'SANDBOX' || /^CHASECK_TEST/i.test(chapa) ? 'Chapa' : '',
    /^(sk|rk)_test_/.test(stripe) ? 'Stripe' : '',
  ].filter(Boolean);
  return {
    mfa_key: !env.MFA_ENCRYPTION_KEY ? 'not set (uses JWT_SECRET)' : 'set',
    jwt_secret: (env.JWT_SECRET ?? '').length >= 32 ? 'ok' : 'too short',
    payments: test.length ? `test keys: ${test.join(', ')}` : chapa || stripe ? 'live keys' : 'not configured',
  };
}

export function securityWarnings(env: NodeJS.ProcessEnv = process.env): string[] {
  const state = securitySettings(env);
  const warnings: string[] = [];
  if (state.jwt_secret !== 'ok') warnings.push('JWT_SECRET is shorter than 32 characters — session tokens can be guessed. Replace it, but first read docs/operations/INCIDENT_RESPONSE.md (two-step sign-in depends on it).');
  if (state.mfa_key !== 'set') warnings.push('MFA_ENCRYPTION_KEY not set — two-step sign-in secrets use JWT_SECRET. Set it to the CURRENT JWT_SECRET value before JWT_SECRET is ever changed (docs/operations/INCIDENT_RESPONSE.md).');
  if (state.payments.startsWith('test')) warnings.push(`Payments use ${state.payments} — anyone can get a paid plan without paying real money. Right for the test period; switch to live keys before launch (docs/backend/SUBSCRIPTIONS.md).`);
  return warnings;
}
