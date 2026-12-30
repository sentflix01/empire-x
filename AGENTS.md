# Repository Working Guide

Before starting a task, read [project-brain/README.md](project-brain/README.md),
then the source documents it points to for that task. Read the relevant code
and tests before changing behavior.

## Working rules

- Treat this as a monorepo: `backend/` owns the API and persistence;
  `frontend-next/` owns the Next.js application; `docs/` is the engineering
  handbook; `project-brain/` is its navigation and governance layer.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) and
  [docs/ENGINEERING_STANDARDS.md](docs/ENGINEERING_STANDARDS.md). Prefer a
  focused branch and change, and do not overwrite or revert unrelated work.
- Keep validation, authentication, authorization, persistence, and business
  rules on the backend. Keep presentation and interaction concerns on the
  frontend. Follow existing typed contracts and validation patterns.
- Write all new code in TypeScript or JavaScript, including scripts, tools and
  generators (`.ts` or `.mjs`, run with Node). Do not add Python or another
  language unless the owner approves that exception first; SQL migrations and
  short shell scripts are fine. See `project-brain/DECISIONS.md`, entry
  2026-12-30.
- For behavior changes, update directly related docs and tests in the same
  change. Record durable architecture or product decisions in
  `project-brain/DECISIONS.md`; put temporary investigation notes in
  `note/` and link them from the task or pull request.
- Never add secrets, live credentials, personal data, or production data to
  Git or project documentation. Use the repository's environment templates.
- When authoritative sources conflict or a task requires an unspecified
  product/security decision, stop and surface the conflict instead of
  silently choosing.

## Owner's standing instructions (2026-12-09)

These add to the rules above; they do not replace any of them. See
`project-brain/DECISIONS.md`, entry 2026-12-09.

- **This is the reference app, not a toy.** This repository and its
  deployment are used by the development and testing teams before launch.
  The production app will be an exact clone of it. Build every change to
  production standard: security, privacy, legal, performance, scalability,
  reliability, health checks and observability.
- **Free first.** Whenever an option costs money (hosting plans, SaaS,
  paid APIs, paid GitHub features, licences), use the free option. If no
  free option can meet the need, implement the best free alternative, record
  the gap and the paid option in `project-brain/DECISIONS.md`, and do not buy
  or sign up for anything.
- **Research before asking.** The rule above still applies: an unspecified
  product, security, privacy or legal decision is surfaced to the owner, not
  chosen silently. Bring the owner a researched recommendation: current best
  practice and standards (OWASP, WCAG, GDPR, Ethiopian law and similar), how
  the most similar platforms handle it (marketplaces, social apps, messaging
  apps), realistic scenarios including abuse, the options with their
  trade-offs, and the option you recommend.
- **Proposed, not final.** When work must continue before the owner answers,
  implement the recommended option only if it is easy to reverse, record it
  in `project-brain/DECISIONS.md` with **Status: Proposed (owner to confirm)**,
  its sources, the options rejected and how to reverse it, and list it for
  the owner. Do not delete or move existing content on a Proposed decision;
  prefer additive, optional changes.
- **Keep the owner informed.** At each step, tell the owner what is being
  done, what was found, what was decided or proposed, and what needs them.
- **Still the owner's:** actions only the owner can take (rotating live
  secrets, account settings on GitHub, Render, Vercel, Supabase or payment
  providers, anything that spends money). Prepare everything, then list the
  exact steps for the owner. Legal and policy texts record that a lawyer
  should review them before the production clone launches.
- **Keep everything; delete only when the owner asks (2026-12-10).** Do
  not delete, remove or move away files, folders, docs, branches, data or
  history unless the owner explicitly asks for that item. This includes
  the confidential folders (`docs/investor/`, `docs/patent/`,
  `docs/people/`, `docs/finance/`), which stay in the repository. Prefer
  additive changes: mark something outdated instead of removing it.
- **Cleanup is only for cost.** Something may be cleaned up only if it
  costs money or paid quota (for example GitHub Actions minutes, storage,
  hosting, paid API calls) and does not help the project. List each item
  for the owner first, with what it costs, why it does not help and how to
  undo the cleanup. Clean it only after the owner approves that item, then
  report what was done.
- **Docs are never removed; keep them current.** Do not delete docs.
  Every change updates the docs it affects in the same change (and
  regenerates generated references such as the API reference), so the docs
  always match the code.

## Validation

Run checks from the package that owns the change. Use the smallest relevant
test first; run the broader gates required by
[CONTRIBUTING.md](CONTRIBUTING.md) before proposing a pull request.

- Frontend: `npm run lint`, `npx tsc --noEmit --pretty false`,
  `npm test` (or the relevant Vitest test), and `npm run build`
  followed by `npm run check:css` as applicable, from `frontend-next/`.
- Backend: `npm run typecheck`, focused Jest tests, `npm run test:db`
  against a local Postgres for SQL or migration changes, and the required
  integration/e2e checks as applicable, from `backend/`.
- Database changes: verify migration ordering, idempotency, and rollback or
  compatibility expectations using the existing migration conventions.

The generated Next.js rules in `frontend-next/AGENTS.md` also apply to
frontend work. Read the installed Next.js documentation they require before
editing Next.js code.
