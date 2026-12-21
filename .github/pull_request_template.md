<!-- This repository is public. Never paste secrets, personal data, customer data or confidential business figures. -->

## What changed, and why

## How to test it

## Checks

- [ ] One concern, small enough to review; the title is a Conventional Commit (`feat(orders): …`)
- [ ] Frontend: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run check:css` (when frontend files changed)
- [ ] Backend: `npm run typecheck`, `npx jest --runInBand` (when backend files changed)
- [ ] Money, sign-in, permissions or personal data: a test covers the change

## Documents

- [ ] The documents that describe this behaviour are updated in this pull request, with a current date
- [ ] API or route files changed: `npm run docs:api` was run
- [ ] A lasting decision is in `project-brain/DECISIONS.md`; a change people should know about is in `project-brain/CHANGELOG.md`
- [ ] Not applicable

## Database

- [ ] No migration
- [ ] New migration: safe to run twice, works with the code that is live now, tested with `npm run test:db`
