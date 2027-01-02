/**
 * main reaches production only through .github/workflows/deploy.yml, after CI
 * and the database migrations. Vercel's Git connection would also deploy every
 * merge at once, before both, and use a second one of the free plan's 100
 * daily deployments. vercel.json was deleted once in a cleanup, so this test
 * keeps the setting.
 *
 * Automated branches (Claude, Dependabot) build no preview: their pushes used
 * up the 100 and the production deploy was refused (1 Jan 2027). A branch whose
 * name ends in -preview still gets one; when several rules match, one true wins.
 */
import { describe, it, expect } from 'vitest';
import config from '../vercel.json';

describe('vercel.json', () => {
  it('turns off Git deployments for main and for automated branches, unless the name ends in -preview', () => {
    expect(config.git.deploymentEnabled).toEqual({
      main: false,
      'claude/**': false,
      'ccr-*': false,
      'dependabot/**': false,
      '**-preview': true,
      '**/*-preview': true,
    });
  });
});
