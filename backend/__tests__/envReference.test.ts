/**
 * docs/operations/ENVIRONMENT_VARIABLES.md is the single env reference
 * (audit NB-159, NB-168). The check itself lives in scripts/check-env-reference.cjs
 * so CI's docs job can run it without installing dependencies.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const ref = require('../../scripts/check-env-reference.cjs');

describe('environment variable reference', () => {
  it('matches the code, workflows and .env templates', () => {
    expect(ref.check()).toEqual([]);
  });

  it('recognises the read patterns the code uses', () => {
    const names = ref.envReadsIn([
      'const a = process.env.ALPHA_ONE;',
      "const b = env['BETA_TWO'];",
      "const c = process.env[x === 'demo' ? 'DEMO_GAMMA' : 'GAMMA'];",
      "intEnv('DELTA_FOUR', 5);",
      'const lower = process.env.notAName;',
    ].join('\n'));
    expect([...names].sort()).toEqual(['ALPHA_ONE', 'BETA_TWO', 'DELTA_FOUR', 'DEMO_GAMMA', 'GAMMA']);
  });

  it('reads only first table cells, and the secrets table separately', () => {
    const parsed = ref.parseReference([
      '## Backend', '| Variable | Notes |', '|---|---|', '| `FOO_BAR` / `BAZ_QUX` | mentions `NOT_THIS` |',
      'Prose `NOR_THIS`.', '## GitHub Actions secrets', '| `SECRET_ONE` | x |',
    ].join('\n'));
    expect([...parsed.vars].sort()).toEqual(['BAZ_QUX', 'FOO_BAR']);
    expect([...parsed.secrets]).toEqual(['SECRET_ONE']);
  });
});
