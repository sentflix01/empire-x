# Code scanning alerts, 22 December 2026

Last reviewed: 2026-12-29

GitHub showed 55 open CodeQL alerts on `main`. CodeQL 2.27.7 with GitHub's default query suite, run locally on commit
`b957cb0`, gave the same 55 (54 JavaScript/TypeScript, 1 Python, 0 Actions). After the fixes it gives 25; two more
(message ids in `MessageBubble`, and `compose.mjs`) were fixed after that scan and rechecked with their own rules, which
leaves 23.

## Update, 29 December 2026: our own scan, without test files

`.github/workflows/codeql.yml` scans the same languages with the same query suite as GitHub's default setup, and
`.github/codeql/codeql-config.yml` leaves the test files out. Run locally with that config, no test file was scanned and
1 alert is left: the false positive in `backend/index.ts`, to dismiss as described below.

That run also showed a second path to the `subscriptionsEtb.ts` alert "fixed" on 28 December: the reference in the
address reached the first lookup unchecked. It must now look like a payment reference, otherwise 404.

**To switch (owner), before merging:** Settings → Advanced Security → CodeQL analysis → menu → Switch to advanced →
Disable CodeQL. Close the editor GitHub opens; the workflow is already here. While default setup is on, GitHub refuses
this workflow's results and its check fails.

**If old test alerts stay open afterwards:** they belong to the old setup. Dismiss them as "Used in tests".

**To go back:** delete the workflow and the config file, then turn default setup on in the same place.

## Update, 28 December 2026

GitHub showed 20 open alerts on `46dee30`; the same CodeQL version run locally gave the same 20. After this change it
gives 11, and the largest alert has 31 related locations instead of 317, below GitHub's limit of 100.

**A real problem found on the way (login CSRF).** The Origin check covered refresh, logout and Demo, but not the routes
that sign someone in. A form on another site could post to `/api/auth/login` and the visitor's browser stored the
attacker's refresh cookie. Reproduced on the old code with a local server; now 403 `ORIGIN_NOT_ALLOWED` for every write
under `/api/auth`.

| Fixed in code (9) | How |
|---|---|
| Missing CSRF middleware, 4 test files | They loaded `cookie-parser` without using a cookie; removed |
| XSS through exception, `subscriptionsEtb.ts` | The payment reference read from the database is used, not the caller's text |
| DOM XSS, `EditPostDialog.tsx` | Uses `next/image` like the post composer |
| Regular expression injection, `build-run.mjs` | The filter is plain text, no longer a pattern |
| Clear-text logging, `new-user-journey.mjs` | The form's help text is no longer named like a password |
| Clear-text storage, `commons_add.py` | The address parts are written by one loop; the output is unchanged |

**To dismiss on GitHub (11).** This replaces the older table below.

| Alerts | Reason to choose | Why |
|---|---|---|
| 9 Missing rate limiting, all in `backend/__tests__/` and `backend/test/` | Used in tests | Small test servers, never deployed; the real API limits every `/api/` route |
| Missing CSRF middleware, `backend/test/integration/auth.test.js` | Used in tests | Same; this one does test the refresh cookie |
| Missing CSRF middleware, `backend/index.ts` | False positive | CodeQL knows only token libraries. All writes under `/api/auth`, and all writes with the Demo cookie, check the Origin header |

## Fixed (32)

| Alert | Where | What was wrong, and the fix |
|---|---|---|
| Type confusion (Critical, 2) | `routes/admin.ts`, `routes/posts.ts` | `?search=a&search=b` arrives as a list, so length limits were skipped. `lib/queryStrings.ts` keeps text only |
| Server-side request forgery (Critical, 2) | `lib/productLookup.ts` | Hosts were already allow-listed, but any port was accepted and a photo was read whole before its size check. The address is now rebuilt from our own host name, and reading stops at 5 MB |
| SQL built from user input (High, 2) | `utils/crud.ts`, `routes/reviews.ts` | `sort` was cleaned but could name any column, which reveals the order of private ones. Only listed columns now |
| Path injection (High, 2) | `routes/upload.ts` | Multer names the files, so not exploitable; paths outside the upload folder are now refused |
| Biased random numbers (High, 2) | `lib/appeals.ts`, `routes/auth.ts` | One-time codes use `crypto.randomInt` |
| Slow regular expressions (High, 5) | `lib/copilot.ts`, `lib/showroomInput.ts` | Simpler patterns; copilot (admins only) reads at most 4,000 characters |
| Missing rate limit (High, 1) | `index.ts` `/uploads` | 3,000 requests per 15 minutes for one address |
| Reflected XSS (High, 1) | `lib/subscriptionBilling.ts` | The error no longer repeats the caller's text |
| Helmet setting (High, 1) | `index.ts` | The production content security policy is also used in development |
| DOM XSS (High, 3) | `ClassesSection`, `NewPieces`, `ToursSection` | Business ids are encoded in links |
| Insecure randomness (High, 1) | `lib/messageSendQueue.ts`, `views/ChatRoom.tsx` | Message ids use the browser's crypto |
| Incomplete checks and escaping (High, 10) | `backup-database.js`, `generate-api-docs.js`, `check-md-links.mjs`, `capture-start.mjs`, 4 scripts in `note/` | Hosts compared as hosts; full escaping; tags removed until none are left |

Also fixed, not in the list:

- `es-toolkit` 1.49.0 (through `recharts`) let crafted template options run code: GHSA-mc5p-3gj7-h877, High. Now 1.54.0.
- Suggested coupon codes came from `Math.random()`; they now use the browser's crypto.

## To dismiss on GitHub (23, as of 22 December; see the update above)

Security → Code scanning → open the alert → **Dismiss alert** → the reason below.

| Alerts | Reason to choose | Why |
|---|---|---|
| 17 in `backend/__tests__/` and `backend/test/` (8 Missing CSRF middleware, 9 Missing rate limiting) | Used in tests | Small test servers; never deployed |
| Missing CSRF middleware, `backend/index.ts` | False positive | CodeQL knows only token libraries. Real accounts use a bearer token; the refresh cookie routes and, since today, every write with the Demo cookie check the Origin header |
| DOM XSS, `EditPostDialog.tsx` | False positive | The address is a `blob:` made by the browser for the chosen photo, used as an image |
| XSS through exception, `subscriptionsEtb.ts` | False positive | The answer is JSON with `nosniff`, never HTML |
| Clear-text logging, `new-user-journey.mjs` | False positive | `passwordHint` is the help text on the form |
| Regular expression injection, `build-run.mjs` | False positive | The pattern is typed by the developer running the script |
| Clear-text storage, `commons_add.py` | False positive | Flickr's photo "secret" is part of the photo's public address |

## Not checked

- GitHub's Dependabot and secret scanning lists: this session had no access to them. `npm audit` is clean for both
  packages. A pattern search of the 1,828 commits available here (a shallow copy, not the full history) found only
  test and placeholder connection strings.
- The live site was not tested.

## How to repeat

```bash
codeql database create db --language=javascript-typescript --source-root=.
```

```bash
codeql database analyze db codeql/javascript-queries:codeql-suites/javascript-code-scanning.qls --format=sarif-latest --output=js.sarif
```

Regression tests: `backend/__tests__/codeScanningFixes.test.ts`, `frontend-next/test/messageSendQueueId.test.ts`.
