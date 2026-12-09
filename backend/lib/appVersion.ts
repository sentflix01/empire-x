/**
 * The backend package version, read once. Resolved from `lib/`, so
 * `../package.json` is `backend/package.json` when the TypeScript source runs
 * (tsx, Docker Compose, tests) and `dist/package.json` in the built image
 * (the Dockerfile copies it there). Reading it from `index.ts` instead points
 * outside the app folder when the source runs, which crashed the Compose
 * backend at start. Never throws: an unreadable file gives `0.0.0`.
 */
let cached: string | undefined;

export function appVersion(): string {
  if (cached === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = String((require('../package.json') as { version?: unknown }).version ?? '0.0.0');
    } catch {
      cached = '0.0.0';
    }
  }
  return cached;
}
