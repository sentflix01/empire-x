# v2.2 — Admin & Analytics

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** Platform Health
> **Goal:** The admin panel gives operators full visibility and control over the platform. Sellers have rich analytics to grow their business. The platform self-regulates through efficient moderation tools.

---

## Scope

| Section | File |
|---------|------|
| Admin dashboard | audit.md (not written) · tasks.md (not written) |
| User management | audit.md (not written) · tasks.md (not written) |
| Content moderation | audit.md (not written) · tasks.md (not written) |
| Revenue & commission | audit.md (not written) · tasks.md (not written) |
| Feature flags UI | audit.md (not written) · tasks.md (not written) |
| Seller analytics | [audit.md](./seller-analytics/audit.md) · [tasks.md](./seller-analytics/tasks.md) |
| Platform metrics | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

**Admin Panel**
- [ ] Dashboard: DAU/MAU, new signups, revenue, active orders, open reports
- [ ] User management: search, filter by role, ban/unban with reason, view profile
- [ ] Content moderation queue: reported posts/products sorted by severity
- [ ] One-click approve/dismiss/delete for moderation items
- [ ] Revenue chart: daily/weekly/monthly, breakdown by commission + fees
- [ ] Feature flags: toggle any flag on/off from UI (no redeploy required)
- [ ] Devops view: server health, DB pool, Redis status, queue status

**Seller Analytics**
- [ ] Showroom: views, unique visitors, top sections, traffic sources
- [ ] Products: views per product, add-to-cart rate, purchase rate
- [ ] Orders: total orders, revenue, average order value, return rate
- [ ] Customers: new vs. returning, geographic distribution
- [ ] All charts: line graph for trends, bar chart for comparison
- [ ] Export data as CSV

**Platform Metrics (internal)**
- [ ] Real-time active users (WebSocket connections)
- [ ] Queue health: pending jobs, failed jobs, processing time
- [ ] Error rate from Sentry: trend over time

---

## Dependencies

- Backend: admin, moderation, devops routes (exist), commission route (exists)
- Frontend: Recharts (already installed), admin layout
- Backend: seller analytics queries (may need new endpoints)
