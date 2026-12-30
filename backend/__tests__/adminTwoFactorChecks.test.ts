/**
 * Admin powers in routes go through isAdminWithMfa (lib/adminMfa.ts), so an
 * admin without two-factor sign-in cannot use them where it is required
 * (audit NB-505). A bare role check would skip that rule.
 */
import fs from 'fs';
import path from 'path';
import { isAdminWithMfa } from '../lib/adminMfa';

const root = path.join(__dirname, '..');
/** The signed-in viewer's role compared directly. Checks of other people's roles and chat roles are fine. */
const BARE = /\b(?:req\.user[!?]?|viewer|me)\.role\s*[!=]==?\s*'admin'/;
/** Setting up two-factor itself has to know the plain role. */
const ALLOWED = new Set(['routes/mfa.ts', 'middleware/auth.ts']);

test('no route or helper checks the admin role without the two-factor rule', () => {
  const found: string[] = [];
  for (const dir of ['routes', 'lib', 'middleware', 'services']) {
    for (const name of fs.readdirSync(path.join(root, dir))) {
      const file = `${dir}/${name}`;
      if (!/\.(ts|js|cjs)$/.test(name) || ALLOWED.has(file)) continue;
      fs.readFileSync(path.join(root, file), 'utf8').split('\n').forEach((line, i) => {
        if (BARE.test(line)) found.push(`${file}:${i + 1}`);
      });
    }
  }
  expect(found).toEqual([]);
});

describe('isAdminWithMfa', () => {
  const saved = process.env.ADMIN_MFA_REQUIRED;
  afterEach(() => { if (saved === undefined) delete process.env.ADMIN_MFA_REQUIRED; else process.env.ADMIN_MFA_REQUIRED = saved; });

  test('where two-factor is required, only an admin who has it on passes', () => {
    process.env.ADMIN_MFA_REQUIRED = 'true';
    expect(isAdminWithMfa({ role: 'admin', mfa_enabled: false })).toBe(false);
    expect(isAdminWithMfa({ role: 'admin' })).toBe(false);
    expect(isAdminWithMfa({ role: 'admin', mfa_enabled: true })).toBe(true);
    expect(isAdminWithMfa({ role: 'user', mfa_enabled: true })).toBe(false);
    expect(isAdminWithMfa(undefined)).toBe(false);
  });

  test('where it is not required, the role is enough', () => {
    process.env.ADMIN_MFA_REQUIRED = 'false';
    expect(isAdminWithMfa({ role: 'admin' })).toBe(true);
  });
});
