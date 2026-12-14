/**
 * lib/scorecard.ts — the admin readiness scorecard no longer reports the
 * removed generated docs trees (docs/log-report/, the docs/Production
 * placeholders) or the removed docs-sync bot (DECISIONS 2026-12-09
 * "Generated documentation", option C).
 */
jest.mock('../lib/alerts', () => ({
  assembleInputs: jest.fn().mockRejectedValue(new Error('no db')),
  evaluate: jest.fn(() => []),
}));

import type { Pool } from 'pg';
import { buildScorecard } from '../lib/scorecard';

const pool = { query: jest.fn().mockResolvedValue({ rows: [{ has_ledger: false }] }) } as unknown as Pool;

describe('buildScorecard', () => {
  it('has no generated-docs signals or checks', async () => {
    const card = await buildScorecard(pool);

    expect(card.liveSignals).not.toHaveProperty('prodDocs');
    expect(card.liveSignals).not.toHaveProperty('logReports');
    expect(card.liveSignals).toHaveProperty('endpoints');

    const labels = card.dimensions.flatMap((d) => d.checks.map((c) => c.label));
    expect(labels).not.toContain('Production encyclopedia');
    expect(labels).not.toContain('Implementation log');
    expect(labels.some((l) => /docs-sync/i.test(l))).toBe(false);
    expect(labels).toContain('Generated API reference checked in CI');
  });
});
