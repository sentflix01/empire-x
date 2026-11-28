# Business & Commerce audit (27–28 Nov 2026)

This audit checks whether owners with no web skills can build a site with templates or builder sections
that looks like a real store's site and sells their products and services. It covers the 30 Business &
Commerce types; the other 9 categories will follow the same method.

## Files

| File | Contents |
|---|---|
| [REPORT.md](REPORT.md) | Summary, real-store patterns, gap matrix, scorecard, recommendations, conflicts |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | What was built, flags, tests, and the after-run results |
| [findings/](findings/) | F-001 to F-013, in the format from `.claude/skills/audit-finding/SKILL.md` |
| [research/competitors.md](research/competitors.md) | Market research with source links and dates |
| `evidence/` | `template-sameness.json`, `run/results.json`, screenshots |
| `scripts/` | `template-sameness.cjs`, `bc-audit-run.mjs` (browser run), `validate-findings.mjs` |

## Rules of engagement

- Active testing ran on the local stack only (`note/2026-11-05-international-audit/scripts/local-stack.sh`),
  with throw-away accounts that the script deletes afterwards. Nothing touched production.
- Web research used a search tool only, because this session can't open outside pages. Each claim links
  to its source, and claims taken only from a seller's own marketing are labelled.
- Every CONFIRMED finding has a code reference or an evidence file.

## Reproduce

```bash
bash note/2026-11-05-international-audit/scripts/local-stack.sh up
source ~/.nodbusiness-local/env.sh
cd frontend-next
node ../note/2026-11-27-business-commerce-audit/scripts/template-sameness.cjs
BC_CHROMIUM=/opt/pw-browsers/chromium node ../note/2026-11-27-business-commerce-audit/scripts/bc-audit-run.mjs ../note/2026-11-27-business-commerce-audit/evidence/run
node ../note/2026-11-27-business-commerce-audit/scripts/validate-findings.mjs
```
