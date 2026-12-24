/**
 * NB-050: routes answer errors in three shapes (docs/backend/API_REFERENCE.md,
 * "Errors"). New code uses lib/apiError.ts ({ error, code, request_id }). This
 * ratchet fails when the number of direct `res.status(4xx/5xx).json(...)`
 * calls in routes grows; when you convert some to apiError, lower BASELINE to
 * the new count in the same change.
 */
import fs from 'fs';
import path from 'path';

const BASELINE = 923; // 2026-12-21

const dir = path.join(__dirname, '..', 'routes');
const count = () => fs.readdirSync(dir).filter((f) => f.endsWith('.ts'))
  .reduce((n, f) => n + (fs.readFileSync(path.join(dir, f), 'utf8').match(/res\.status\([45]\d\d\)\.json\(\{/g) ?? []).length, 0);

it('adds no direct error responses in routes (use lib/apiError.ts)', () => {
  expect(count()).toBeLessThanOrEqual(BASELINE);
});

it('keeps BASELINE tight, so a conversion is locked in', () => {
  // Lower BASELINE when this fails: the count went down.
  expect(BASELINE - count()).toBeLessThan(25);
});

it('answers rate limits with a machine-readable code', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.ts'), 'utf8');
  expect(index).toMatch(/message: \{ error: 'Too many requests, try again later', code: 'RATE_LIMITED' \}/);
});
