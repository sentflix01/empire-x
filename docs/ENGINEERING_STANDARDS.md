# Nodbusiness — Engineering Standards

> Last reviewed: 2026-12-22 (services, route file size, what a date means); 2026-12-21
> Owner: engineering lead (the founder until one is hired)

> Rules every developer follows. Consistency reduces friction, bugs, and arguments.
> Update this document via ADR when standards change — don't edit silently.

---

## Git Workflow

### Branching Strategy

```text
main                    ← production-ready code; deploy.yml deploys it after CI passes
  └── develop           ← integration branch (optional, for larger teams)
       ├── feat/nearby-map
       ├── feat/chapa-payments
       ├── fix/direct-order-null-check
       └── chore/update-dependencies
```

| Branch prefix | Use for |
|---|---|
| `feat/` | New features |
| `fix/` | Bug fixes |
| `chore/` | Maintenance (deps, CI, docs) |
| `refactor/` | Code improvements without behavior change |
| `hotfix/` | Emergency fix directly branched from main |

### Commit Message Format

Follow [Conventional Commits](https://www.conventionalcommits.org):

```text
<type>(<scope>): <short summary>

[optional body]

[optional footer]
```

**Types:** `feat` · `fix` · `chore` · `refactor` · `docs` · `test` · `perf` · `ci`

**Examples:**
```text
feat(direct-orders): add receipt upload route
fix(profiles): remove duplicate PUT /me/upsert handler
chore(deps): update next to 16.4.6
docs(adr): add ADR-012 for ALLOWED_TABLES
refactor(crud): add validateTable guard to all CRUD functions
perf(feed): rewrite feed query to sort by feed_rank using CTE
```

### Pull Request Checklist

Before opening a PR:
- [ ] Branch is up-to-date with main
- [ ] Backend (`backend/`): `npm run typecheck` and `npx jest --runInBand` pass; `npm run test:db` against a local Postgres for SQL or migration changes
- [ ] Frontend (`frontend-next/`): `npm run lint`, `npx tsc --noEmit`, `npm test` (Vitest), `npm run build` and `npm run check:css` pass (the lint includes the jsx-a11y accessibility rules and fails on any warning)
- [ ] E2E (`frontend-next/`): `npx playwright test` for changes to critical flows (CI runs it on every PR)
- [ ] No secrets or credentials in the diff
- [ ] Feature has a feature flag if gradual rollout is needed
- [ ] ADR added if this is a significant architectural change
- [ ] API docs updated if new endpoints were added

PR title follows conventional commits format.
PR description explains: what changed, why, how to test.

### Code Review Guidelines

**For the reviewer:**
- Review within 24 hours
- Focus on correctness, security, and maintainability — not style (that's what linters are for)
- Ask questions, don't make demands: "What do you think about X?" not "You must do X"
- Approve if it works and is safe, even if you'd have done it differently

**For the author:**
- Keep PRs small — one concern per PR
- Add context in the description, don't make the reviewer guess
- Respond to every comment before merging

---

## Naming Conventions

### Backend (Node.js)

| Thing | Convention | Example |
|---|---|---|
| Files | camelCase | `featureFlags.ts`, `crud.ts` |
| Route files | plural nouns | `products.js`, `orders.js` |
| Functions | camelCase | `getOrCreateWallet()` |
| Constants | UPPER_SNAKE | `LOW_STOCK_THRESHOLD`, `ALLOWED_TABLES` |
| SQL columns | snake_case | `seller_id`, `created_at` |
| API routes | kebab-case | `/api/price-alerts`, `/api/direct-orders` |

### Frontend (Next.js / TypeScript)

| Thing | Convention | Example |
|---|---|---|
| Component files | PascalCase | `ProductCard.tsx` |
| Hook files | camelCase `useX` | `useCollapse.ts` (`use-debounce.ts` and `use-mobile.tsx` are kept from the shadcn/ui generator; do not add new kebab-case hooks) |
| Context files | PascalCase + Context | `AuthContext.tsx` |
| Utility files | camelCase | `generateInvoice.ts` |
| CSS classes | Tailwind only | No custom CSS |
| Client env vars | `NEXT_PUBLIC_` prefix | `NEXT_PUBLIC_API_BASE_URL` |
| Types/interfaces | PascalCase | `interface ProductCard { ... }` |

### Theme tokens and Tailwind v4

Tailwind v4 has no `tailwind.config.js`. **`frontend-next/app/globals.css` is the only theme
configuration**: colours, radius and animations live in its `@theme inline` block, and plugins
load there with `@plugin`. Tailwind silently generates nothing for a utility whose token is not
defined (for example `bg-card` without `--color-card`). That hid card, button and dialog
styling across the site from July to October 2026.

- To add a design token (a colour, radius or animation), define its CSS variable for light and
  `.dark`, then add it to `@theme inline`. Never add a `tailwind.config.js`.
- A shadcn component added with the CLI may need new tokens (for example `sidebar-*`). Add
  them to `@theme` in the same change.
- `npm run check:css` (run after `npm run build`, and blocking in CI) fails when the source
  uses a theme or plugin utility that the build did not generate. Fix the token or the typo.
  Add to `ALLOWED` in `frontend-next/scripts/check-css-utilities.mjs` only for strings that are not classes,
  with a reason.

---

## API Standards

Every endpoint must have:

1. **Authentication** — `requireAuth` or explicit public justification
2. **Input validation** — check required fields, validate types and lengths
3. **Error handling** — try/catch; return errors through `backend/lib/apiError.ts`, which sends `{ error, code }` (plus `request_id` when present, and `fields` for 422 validation errors)
4. **Ownership check** — mutations verify the user owns the resource (or is admin)
5. **HTTP status codes** — 200 (ok), 201 (created), 400 (bad request), 401 (unauth), 403 (forbidden), 404 (not found), 500 (server error)

```ts
// ✅ Good endpoint pattern (backend/routes/*.ts)
import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { getRecord, updateRecord } from '../utils/crud';
import * as apiError from '../lib/apiError';
import logger from '../lib/logger';

const router = Router();

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    // 1. Validate input
    const { title } = req.body as { title?: string };
    if (!title) return apiError.validationError(res, 'title is required', [{ field: 'title', message: 'Required' }]);

    // 2. Check resource exists
    const existing = await getRecord('products', req.params.id);
    if (!existing) return apiError.notFound(res, 'Product not found');

    // 3. Check ownership
    if (existing.seller_id !== req.user!.id && req.user!.role !== 'admin') {
      return apiError.forbidden(res);
    }

    // 4. Perform operation
    const updated = await updateRecord('products', req.params.id, { title });
    if (!updated) return apiError.notFound(res, 'Product not found');

    // 5. Return result
    return res.json(updated);
  } catch (err) {
    logger.error({ err: (err as Error).message, route: 'PUT /api/products/:id' }, 'Failed to update product');
    return apiError.serverError(res, 'Failed to update product');
  }
});

module.exports = router; // routes are mounted with require() in backend/index.ts
```

---

## Database Standards

| Rule | Enforcement |
|---|---|
| UUID primary keys | Default — `gen_random_uuid()`; `BIGSERIAL` is allowed for append-only log tables (e.g. `migrate36.js`, `migrate70.js`, `migrate72.js`) |
| Timestamps on all tables | `created_at` always; `updated_at` on mutable tables |
| Parameterized queries | Never string-concatenate SQL with user input |
| ALLOWED_TABLES validation | `backend/utils/crud.ts` — validated before every query |
| Migrations are idempotent | Always use `IF NOT EXISTS` |
| No hardcoded IDs in migrations | Use SELECT to find related records |
| Backwards-compatible migrations | Add columns, don't drop them mid-flight |

---

## Frontend Standards

| Rule | Why |
|---|---|
| Server Components by default | Less JS shipped to browser |
| `'use client'` only when needed | Avoid unnecessary client bundles |
| `useAuth()` not `auth.me()` directly | Single source of truth |
| TanStack Query for server data | Caching, refetch, loading states |
| `sonner` toast for feedback | Consistent UX |
| `next/image` for all images | Auto-optimization |
| `NEXT_PUBLIC_` for client env vars | Next.js requirement |
| TypeScript on all new files | Type safety |

---

## Performance Rules

Taken from `docs/best-practice/` on 2026-12-21, when that folder became reference reading (audit NB-190).

| Rule | Where it applies |
|---|---|
| Every list endpoint has a limit; never send a whole table | All `GET` list routes |
| Map and nearby queries filter by distance in the database and have a limit | `backend/routes/maps.ts` |
| Read single values from the Zustand stores, not new objects made on each render | `frontend-next/store/` |
| Calls to other companies' services have a time limit | `backend/lib/`, `backend/routes/` |
| Load heavy libraries (maps, charts, PDF) only where they are used | `next/dynamic` or `import()` |

---

## Security Standards

| Rule | Applied where |
|---|---|
| Input validation on every endpoint | All routes |
| Parameterized SQL | All DB queries |
| Ownership check before mutation | All PUT/DELETE routes |
| `requireAuth` on all protected routes | All non-public routes |
| `requireAdmin` on admin operations | Admin routes |
| No secrets in code | Environment variables only |
| No `console.log` of request bodies | Logging standards |
| File uploads: MIME + size validation | Upload middleware |

---

## Routes and services (backend)

A route file reads the request, checks who is asking, calls a function and answers. Rules and SQL that are used twice, by
a job, or that make a route long go into `backend/services/<domain>.ts` (or `backend/lib/` for small helpers): plain
functions without `req` or `res`, so a job and a test can call them. `services/orderExpiry.ts`,
`services/orderMessages.ts`, `services/directOrderRecords.ts` and `services/messageSearch.ts` are examples.

We do not rewrite working routes for this (audit NB-051). Move a part out when you change it. The large route files may
only get smaller: `backend/__tests__/moduleLayers.test.ts` holds a line limit for each, and 700 for every other route file.

## Testing Standards

| Test type | When | Tool |
|---|---|---|
| Backend unit and route tests | Every route and library | Jest (`backend/__tests__/`, `npx jest --runInBand`) |
| Backend database tests | SQL and migrations | Jest against a real Postgres (`npm run test:db`) |
| Frontend unit and component tests | Components, hooks, utilities | Vitest + Testing Library (`frontend-next/test/`, `npm test`) |
| E2E tests | Critical user flows | Playwright (`frontend-next/e2e/*.spec.ts`, `npx playwright test`; CI job `e2e`, plus `.github/workflows/e2e-messaging.yml`) |

**Minimum coverage requirement:** Every new API endpoint should have at least one happy-path and one error-path test.

**Running tests:**
These match the blocking jobs in `.github/workflows/ci.yml`:

```bash
# Backend
cd backend && npx tsc --noEmit && npm run migrate && npm run test:db && npx jest --runInBand --forceExit
# Frontend
cd frontend-next && npm run lint && npx tsc --noEmit && npm run typecheck:strict && npm test && npm run build && npm run check:css
# E2E (needs the local stack running)
cd frontend-next && npx playwright test
```

`npm test` in `backend/` runs only the live-server script `test/e2e.test.js`, which is
not a CI gate. CI also runs `node scripts/docs-freshness.mjs --changed origin/main`:
every changed doc must carry a `Last updated:` or `Last reviewed:` date within 31 days.

**What a date on a page means (audit NB-318).** `Last updated` and `Last reviewed` say when the page was edited, not
that every line was checked. Say what you did next to the date, for example `2026-12-22 (§4 only)`. If you compared the
page with the code, write `checked against the code`. CI refuses a change that only moves the date unless the line says
`checked`, so dates cannot be stamped in bulk again. On 2026-12-05 one commit re-dated 71 pages; 12 of them had 2 or 3 other lines
changed, so read that date as "edited", not "checked".

Editing on Studio's Live preview has its own browser tests,
`frontend-next/e2e/studio-preview-editing.spec.ts` (DECISIONS 2026-12-20, Step 7). They
sign in with the seeded E2E account and cover what jsdom cannot: typing over words and
Undo, "Add" for empty words, a wrong and a right phone number, moving a list item, the
Words menu by keyboard (focus comes back), axe on the chosen section, and dragging a list
item by its grip (Step 8): with the mouse (drop, Undo, Esc), and with a finger at phone size
(a swipe on the grip scrolls, a short press lifts the item; touch is sent through the
Chrome DevTools Protocol, so that test runs in Chromium only), and settings on the page
(Step 9): a section's switch reaches the page and the form, Esc returns focus and Undo
works; a list item's Availability shows "Sold out", with axe on the settings panel; and at
phone size one tap on a card shows its tools and its settings open in a bottom sheet; and the last
words on the page (Step 10): a car's mileage typed over inside its line of facts (computer and
phone), and words the page does not show opened in Settings from the Words menu, typed with no
pause (the preview's data arrives late and must not undo keys), with axe on the panel. The unit
guard `frontend-next/test/showroom/pageWordsGuard.test.tsx` draws every section with words in all
fields and fails when a field the page does not draw is missing from `OFF_PAGE_WORDS` /
`OFF_PAGE_ITEM_WORDS` (`lib/inlineSettings.ts`), or a field type has no way on the page. When a change
touches `components/showroom/studio/`, `BuilderPreview` or `ShowroomCreate`, run it
against a production build (`npx playwright test e2e/studio-preview-editing.spec.ts
--project=chromium`); keys are pressed with no pause, so it also catches focus races a
person would rarely hit.
CI also runs these tests in Safari's engine, WebKit, which every iPhone browser uses
(DECISIONS 2026-12-21, Step 12): `--project=studio-webkit` (a computer) and
`--project=studio-iphone` (the tests tagged `@phone`). Tag a phone-size test `@phone`. Tag
one that needs the Chrome DevTools Protocol `@chromium-only`, and add a test beside it that
checks the same feature in every engine, as the finger drag does. Playwright's WebKit on Linux
is not Safari itself: it has no on-screen keyboard, and Safari on a Mac handles focus on a
clicked button differently, so try a change to focus or typing on a real iPhone too.
`e2e/studio-website-history.spec.ts` (DECISIONS 2026-12-22, Step 14) runs in the same three
projects, on the real API with the seeded seller: preview, Restore, Undo and Update; deleting a
version with the keyboard alone, with axe; and the phone screens. Each test publishes its own
website and deletes it. Run it when a change touches the history screen or `lib/showroomHistory.ts`.
`e2e/studio-typing-speed.spec.ts` is the speed guard: on a page with every section and 24
products, with the CPU slowed 4×, typing and choosing a section must stay under 600 ms at p75
(3× the 200 ms INP "good" limit). If it fails, read the numbers in the failure message, then
profile the change (redraws of every section or field are the usual cause).

---

## Logging Standards

Use Pino (structured JSON logs) on the backend. Never use `console.log` in production code.

```ts
// ✅ Use Pino
import logger from '../lib/logger';
logger.info({ userId: req.user.id, orderId: order.id }, 'Order created');
logger.error({ err: err.message, route: '/api/products' }, 'Failed to create product');

// ❌ Avoid
console.log('Order created:', order);
```

**Never log:**
- Passwords or password hashes
- JWT tokens
- Full request bodies containing credentials
- Database connection strings
- API keys or secrets

---

## Feature Flag Standard

Every new feature that's not a bug fix should be behind a feature flag:

1. Add the flag to `DEFAULT_FLAGS` in `backend/lib/featureFlags.ts`
2. Check the flag in the route or component
3. Default to `false` (disabled) for new features
4. Enable gradually: 1% → 10% → 50% → 100%
5. Remove the flag check once the feature is fully rolled out

```ts
// Backend
import { isEnabled } from '../lib/featureFlags';
if (await isEnabled('chapa_payments', req.user.id)) {
  // chapa payment logic
}
```

```tsx
// Frontend (via API)
const { data: flags } = useQuery({
  queryKey: ['flags'],
  queryFn: () => client.get('/api/flags').then(r => r.data),
})
if (flags?.chapa_payments?.enabled_for_user) {
  // show Chapa button
}
```
