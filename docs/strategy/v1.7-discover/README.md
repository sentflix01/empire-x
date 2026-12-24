# v1.7 — Discover

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** Content Discovery
> **Goal:** Users can find anything — people, products, businesses, tasks, jobs — in under 10 seconds. The explore and search experience surfaces the right content at the right time.

---

## Scope

| Section | File |
|---------|------|
| Global search | [audit.md](./global-search/audit.md) · [tasks.md](./global-search/tasks.md) |
| Explore / trending | audit.md (not written) · tasks.md (not written) |
| Nearby map | audit.md (not written) · tasks.md (not written) |
| People suggestions | audit.md (not written) · tasks.md (not written) |
| Hashtag pages | audit.md (not written) · tasks.md (not written) |
| Category browsing | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

- [ ] Search returns results in < 800ms
- [ ] Search covers: users, products, showrooms, posts, tasks, jobs, events, hashtags
- [ ] Search shows instant suggestions as user types (debounced, 300ms)
- [ ] Recent searches saved locally, clearable
- [ ] Trending section: top hashtags, trending posts, popular showrooms, open tasks
- [ ] Trending data refreshed every 5 minutes (Redis cache)
- [ ] Nearby map: shows products, businesses, and tasks within chosen radius
- [ ] Map clusters pins at zoom-out, expands at zoom-in
- [ ] Tapping a pin shows profile peek modal without leaving the map
- [ ] People suggestions: "People you may know" based on mutual follows, location
- [ ] Dismissed suggestions never reappear
- [ ] Hashtag page: all posts with that tag, sorted by recency + engagement
- [ ] Category pages: products filtered by category with sort options

---

## Dependencies

- Backend: search, trending, suggestions, maps, hashtags routes (all exist)
- Backend: Redis cache for trending (exists)
- Frontend: Leaflet map (exists), search debounce, suggestion dropdown
