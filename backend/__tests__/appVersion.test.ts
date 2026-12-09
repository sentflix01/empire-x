import path from 'path';
import { appVersion } from '../lib/appVersion';

describe('appVersion', () => {
  it('reads the backend package version from lib/, which resolves in source and in dist', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require(path.join(__dirname, '..', 'package.json')) as { version: string };
    expect(appVersion()).toBe(pkg.version);
  });
});
