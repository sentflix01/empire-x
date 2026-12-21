# frontend-next/components/admin/AdminCharts

> Last reviewed: 2026-12-21

## 1. What is this?

**Admin component module**: the overview's revenue area chart and orders-by-status donut (audit NB-335).

## 2. Why does it exist?

recharts is large. `views/Admin.tsx` loads this file with `next/dynamic` (no server rendering, a sized placeholder
while loading), so the other admin tabs never download it.

## 3. What does it do?

`RevenueAreaChart({ data })` and `OrdersDonut({ data })`, coloured from `lib/colorTokens` (`HEX`).

## 4. What does it touch?

Nothing but rendering. Guard: `frontend-next/test/perf/lazyHeavyLibraries.test.ts`.
