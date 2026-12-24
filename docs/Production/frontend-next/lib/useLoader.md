# frontend-next/lib/useLoader

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared frontend hook.** Loads data for a page and reports `loading`, `ready` or `error`, with `retry` (audit NB-324).

## 2. Why does it exist?

Pages turned a failed request into an empty list (`.catch(() => setRows([]))`), so a network error read as "no
websites" or "nothing trending", and people had no way to try again.

## 3. What does it do?

`useLoader(load, deps)` returns `{ data, status, retry, setData }`. `deps` restart the load like an effect's
dependencies; a load that finishes after unmount or after a newer load is ignored. Pages render
`components/ui/ErrorState` with Retry on `error`. Used by `views/Showrooms.tsx` and `views/Explore.tsx`. Pages that move
to React Query later (NB-090) can drop it.

## 4. What does it touch?

React state only. Tests: `frontend-next/test/states/loadFailures.test.tsx`.
