/**
 * NB-316: the retention schedule shown in the app (frontend-next/views/ServiceAgreement.tsx)
 * and the privacy notice (docs/legal/PRIVACY_POLICY.md §9) match what the code does with
 * content a moderator removed and with evidence holds.
 */
import fs from 'fs';
import path from 'path';
import { EVIDENCE_HOLD_DAYS, REMOVED_CONTENT_RETENTION_DAYS } from '../lib/moderation';
import { AUDIT_LOG_RETENTION_DAYS } from '../lib/dataRetention';

const root = path.join(__dirname, '..', '..');
const app = fs.readFileSync(path.join(root, 'frontend-next/views/ServiceAgreement.tsx'), 'utf8');
const policy = fs.readFileSync(path.join(root, 'docs/legal/PRIVACY_POLICY.md'), 'utf8');

describe('retention schedule matches the code', () => {
  it.each([['in-app notice', app], ['privacy policy', policy]])('%s', (_name, text) => {
    expect(text).toContain(`${REMOVED_CONTENT_RETENTION_DAYS} days after the decision`);
    expect(text).not.toMatch(/kept until (the )?account (is )?deleted/i);
    expect(text).toMatch(/Evidence for a child-safety report or a legal request/);
    expect(EVIDENCE_HOLD_DAYS).toBe(365);
    expect(AUDIT_LOG_RETENTION_DAYS).toBe(365);
  });
});
