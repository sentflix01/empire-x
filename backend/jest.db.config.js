/**
 * Database-backed tests: the same routes and migrations against a real
 * Postgres, without the mocked pool every other suite uses. The mocked pool
 * let wrong column names, a lost "$" placeholder, an untyped interval and a
 * migration that broke deploys all pass review in October 2026.
 *
 *   npm run test:db   (needs DATABASE_URL pointing at a local or CI database)
 */
const base = require('./package.json').jest;

module.exports = {
  ...base,
  // A regex rather than a glob so it matches on Windows paths too.
  testMatch: undefined,
  testRegex: String.raw`test[\\/]db[\\/].+\.db\.test\.[jt]s$`,
  testPathIgnorePatterns: ['/node_modules/'],
  testEnvironment: '<rootDir>/test/db/environment.js',
  setupFilesAfterEnv: ['<rootDir>/test/db/setup.js'],
  testTimeout: 120000,
  // NB-094: this suite's own floor, 1 point under its coverage on 2026-12-21
  // (statements 56.2, branches 67.2, functions 73.2). Raise it as tests land.
  coverageDirectory: 'coverage-db',
  coverageThreshold: { global: { statements: 55, branches: 66, functions: 72, lines: 55 } },
};
