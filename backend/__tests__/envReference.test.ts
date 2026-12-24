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

  // NB-344: repository variables (`vars.X`) have their own table, checked against the workflows.
  it('reads the GitHub Actions variables table separately, and finds every vars.X a workflow uses', () => {
    const parsed = ref.parseReference(['## GitHub Actions variables', '| `REPO_VAR` | x |', '## Backend', '| `APP_VAR` | x |'].join('\n'));
    expect([...parsed.repoVars]).toEqual(['REPO_VAR']);
    expect([...parsed.vars]).toEqual(['APP_VAR']);
    const used = ref.workflowRepoVars();
    expect(used.get('ALLOW_MIGRATE_WITHOUT_BACKUP')).toBe('.github/workflows/deploy.yml');
    expect(used.has('ALLOW_UNCONFIGURED_SAFETY_JOBS')).toBe(true);
  });

  // NB-349: every variable required in production is set in render.yaml and the production template.
  it('finds the backend variables required in production', () => {
    const required = ref.requiredBackendVars([
      '## Backend (Render)', '| Variable | Format | Required | Notes |', '|---|---|---|---|',
      '| `MUST_ONE` | x | ✅ Yes | a |', '| `MUST_TWO` | x | **Yes in production** | b |', '| `MAYBE` | x | No | c |',
      '## Frontend (Vercel)', '| `FRONT_ONLY` | x | All | ✅ Yes |',
    ].join('\n'));
    expect([...required].sort()).toEqual(['MUST_ONE', 'MUST_TWO']);
    const render = ref.activeTemplateNames('render.yaml');
    expect(render.has('SUPABASE_URL')).toBe(true);
    expect(render.has('STRIPE_SECRET_KEY')).toBe(false); // commented out in render.yaml
  });
});
