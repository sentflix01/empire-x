/**
 * The breach playbook (docs/operations/INCIDENT_RESPONSE.md, audit NB-161) says:
 * before rotating JWT_SECRET, set MFA_ENCRYPTION_KEY to the old JWT_SECRET.
 * These tests keep that advice true.
 */
const query = jest.fn();
jest.mock('../db/pool', () => ({ __esModule: true, default: { query: (...a: unknown[]) => query(...a) } }));

import { checkSecondFactor, decryptSecret, encryptSecret, generateRecoveryCodes, type MfaRow } from '../lib/mfa';

const saved = { jwt: process.env.JWT_SECRET, mfa: process.env.MFA_ENCRYPTION_KEY };
const OLD = 'old-secret-for-this-test-only-0123456789';
const NEW = 'new-secret-for-this-test-only-0123456789';
const USER = '00000000-0000-4000-8000-000000000001';

beforeEach(() => {
  query.mockReset();
  delete process.env.MFA_ENCRYPTION_KEY;
  process.env.JWT_SECRET = OLD;
});
afterAll(() => {
  if (saved.jwt === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = saved.jwt;
  if (saved.mfa === undefined) delete process.env.MFA_ENCRYPTION_KEY; else process.env.MFA_ENCRYPTION_KEY = saved.mfa;
});

function setUp() {
  const enc = encryptSecret('AUTHENTICATOR', USER);
  const { codes, stored } = generateRecoveryCodes();
  const row: MfaRow = { user_id: USER, totp_secret_enc: enc, enabled_at: new Date(), last_used_step: null, recovery_codes: stored };
  query.mockImplementation(async (sql: string) => (sql.startsWith('SELECT') ? { rows: [row] } : { rowCount: 1, rows: [] }));
  return { enc, code: codes[0] };
}

it('keeps authenticators and recovery codes working when MFA_ENCRYPTION_KEY gets the old JWT_SECRET', async () => {
  const { enc, code } = setUp();
  process.env.MFA_ENCRYPTION_KEY = OLD;
  process.env.JWT_SECRET = NEW;
  expect(decryptSecret(enc, USER)).toBe('AUTHENTICATOR');
  expect(await checkSecondFactor(USER, code, { allowRecovery: true, requireEnabled: true })).toBe('recovery');
});

it('loses both when JWT_SECRET is rotated alone', async () => {
  const { enc, code } = setUp();
  process.env.JWT_SECRET = NEW;
  expect(() => decryptSecret(enc, USER)).toThrow();
  expect(await checkSecondFactor(USER, code, { allowRecovery: true, requireEnabled: true })).toBeNull();
});
