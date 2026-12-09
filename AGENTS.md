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
- For behavior changes, update directly related docs and tests in the same
  change. Record durable architecture or product decisions in
  `project-brain/DECISIONS.md`; put temporary investigation notes in
  `note/` and link them from the task or pull request.
- Never add secrets, live credentials, personal data, or production data to
  Git or project documentation. Use the repository's environment templates.
- When authoritative sources conflict or a task requires an unspecified
  product/security decision, follow the owner's standing instructions below:
  decide from researched evidence and record the decision visibly. Never
  choose silently.

## Owner's standing instructions (2026-12-09)

These apply to every task until the owner changes them. See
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
- **Decide on the owner's behalf.** When a product, security, privacy or
  legal decision is open, do not wait for the owner. Research it first:
  current best practice and standards (OWASP, WCAG, GDPR, Ethiopian law and
  similar), and how the most similar platforms handle it (marketplaces,
  social apps, messaging apps). Weigh realistic scenarios, including abuse.
  Choose the option an expert would defend, implement it, and record it in
  `project-brain/DECISIONS.md` as "Decided by agent on the owner's behalf"
  with the sources, the options rejected and how to reverse it.
- **Still the owner's:** actions only the owner can take (rotating live
  secrets, account settings on GitHub, Render, Vercel, Supabase or payment
  providers, anything that spends money). Prepare everything, then list the
  exact steps for the owner. Legal and policy texts follow the rule above,
  and each records that a lawyer should review it before the production
  clone launches.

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
