# scripts/generate-api-docs.js - API Reference Generator (anti-drift)

## 1. What is this?

**Operational script.** Parses the `index.ts` mounts and `app.<method>()` routes plus every `routes/*.ts` registration (method, path, auth, source line) and regenerates `docs/backend/API_REFERENCE.md`, `docs/backend/openapi.json` and `backend/api-catalog.json` (git-ignored).

## 2. Why does it exist?

So the API catalogue cannot drift from the code. PR rule: changed routes? Run `npm run docs:api` and commit the output. `__tests__/openapi.test.ts` fails when the committed `openapi.json` is stale.

## 3. What does it do?

- Reads each registration argument by argument: the path may be a string or an array of strings (`router.post(['/apply', '/use'], …)` gives two entries).
- Auth comes from `requireAdmin` / `requireAuth` / `optionalAuth` in the middleware arguments, from a spread of a `const X = [ … ]` array in the same file (`...ownerOnly`), or from `router.use(requireAuth…)`. A spread it cannot resolve **fails the run** rather than being listed as public (audit NB-032, NB-108).
- `/health` and `/metrics` from `index.ts` are listed under the `index` module; the `/{*path}` 404 catch-all is not. `/uploads/*` (static files mounted with `app.use`) is not listed.
- Tests: `__tests__/generateApiDocs.test.ts` (fixtures: `routes/subscriptionsEtb.ts`, `routes/referral.ts`) and `__tests__/openapi.test.ts`.

## 4. What does it touch?

Reads `backend/index.ts` and `backend/routes/*.ts`; writes the three output files above.
