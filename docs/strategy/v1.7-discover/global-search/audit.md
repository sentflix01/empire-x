# Global Search — Audit

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../../product/ROADMAP.md) and [decisions](../../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


## Architecture as audited (August 2026 — may describe planned routes that were never built)

- Backend: `GET /api/search?q=xxx` — full-text PostgreSQL search
- Returns: `{ users[], products[], showrooms[], posts[] }`
- Frontend: `/search` page

## Global Standard Search UX

### Phase 1 — Search Input
```text
User types → debounce 300ms → show instant suggestions dropdown
```

Suggestions dropdown shows:
- Recent searches (localStorage, max 5)
- Popular searches (from trending)
- Quick results: first 3 matching users + first 3 matching products

### Phase 2 — Results Page
```text
User hits Enter / clicks result → full results page with tabs
```

Results tabs:
- All (mixed)
- People
- Products
- Showrooms
- Posts
- Tasks
- Jobs
- Events
- Hashtags (#)

### Quality Requirements

| Requirement | Standard |
|-------------|----------|
| Response time | < 800ms |
| Typo tolerance | "iphone" matches "iPhone" |
| Empty results | `<EmptyState>` with suggestions |
| No results | "No results for X. Try: [popular searches]" |
| Result count | "47 results for 'coffee'" |
| Highlighted matches | Query term **bold** in results |
| Recent searches | Saved to localStorage, shown as chips |
| Clear history | "Clear recent searches" button |

## Issues to Investigate

- [ ] Does the search have instant suggestions while typing?
- [ ] Does it cover all 8+ entity types with tabs?
- [ ] Is there highlighted match text in results?
- [ ] Are recent searches saved and shown?
- [ ] Does search work on mobile keyboard (dismiss keyboard on submit)?
