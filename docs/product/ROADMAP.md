# Nodbusiness — Product Roadmap

> **Last updated:** 2026-12-21 (rewritten from the code: audit NB-135, batch 29)
>
> What exists, what comes next and what waits. "Now" was checked against the code. "Next" and "Later" were
> confirmed by the owner on 2026-12-21 and carry no dates: the order matters, the calendar does not.
> The earlier five-phase version: `git show 29e90896:docs/product/ROADMAP.md`.
>
> Related: [PRD.md](PRD.md) (what each feature is for) · [NORTH_STAR.md](NORTH_STAR.md) (how success is measured) ·
> [POST_LAUNCH_FEATURES.md](POST_LAUNCH_FEATURES.md) (deferred areas) ·
> [platform model decisions](../decisions/platform-model-decisions.md) (money rules).

**Rule for every item:** Nodbusiness earns from business subscriptions, charges no commission and never holds a
customer's money (decision 2026-10-16). An item that breaks this rule needs a new owner decision before any design work.

---

## Now — built and in the app

This deployment is the pre-launch reference app; production will be a clone of it (decision 2026-12-09).

| Area | What is there |
|---|---|
| Selling | Websites from templates with the Studio builder, products with options and stock, services, rooms, classes, tours, deliveries, coupons, delivery tracking, returns, wishlists with price alerts |
| Ordering | Direct and guest orders: the buyer pays the seller, the seller confirms (PRD-007) |
| Billing | Prepaid ETB plans through Chapa, USD plans through Stripe (PRD-004, PRD-008) |
| Community | Feed, comments, stories, polls, hashtags, follow, referral points |
| Messages | One-to-one chats, requests, groups, channels, photos, live delivery (PRD-010) |
| Trust | Verified-customer reviews (PRD-011), seller verification, reports, appeals, block, mute, restrict |
| Insight | Business analytics with CSV export (PRD-005) |
| Account | Two-step sign-in, minimum age 18, privacy settings, data export, account and business deletion (PRD-009) |
| Reach | Nearby map, search, web push, installable web app with an offline page, English with Amharic being translated |

---

## Next — before the production clone launches

1. **Finish the audit.** Close the open findings and the owner-only steps in `project-brain/CHANGELOG.md` and
   `project-brain/DECISIONS.md`: rotated secrets, working daily backups, provider settings.
2. **Legal review** of the Terms, Privacy Policy, Community Guidelines and moderation policy.
3. **A company domain**, which order emails and the published addresses depend on.
4. **Amharic** approved and complete on buyer screens (TD-035).
5. **Real sellers in Addis Ababa** using it end to end, measured against the North Star.
6. **Trust gaps that remain:** image checks for known abuse material, reporting a story reply on its own (TD-037),
   the two unsaved privacy switches (TD-036).

---

## Later — only with evidence that people need it

| Item | State today | Condition |
|---|---|---|
| Business API keys and webhooks | Tables and lists exist; nothing sends or accepts them; creating is off (`business_integrations`) | Build the sending and checking part first |
| Personalised feed | Flag exists, off (`personalized_feed`) | Owner decision on the ranking rule |
| Promoted posts | Flag, off (`promoted_posts`) | Advertising rules and labels |
| Community groups, video posts, live streaming, swipe feed, virtual gifts | Flags, off; no working feature behind them | Moderation for images and video first |
| Jobs, events, courses, tasks and gigs, group collections | Deferred | [Re-entry rules](POST_LAUNCH_FEATURES.md) |
| More languages and currencies, other countries | Not started | Ethiopia works first |
| Full-text search engine, read replicas, separate queue workers | Not needed at today's size | A measured limit is reached |
| Native Android and iOS apps, public API | Not started | Repeated use of the web app |

---

## Needs a new decision — conflicts with the money rule

These were in the earlier roadmap. They contradict the decision of 2026-10-16 and **must not be designed, announced
or shown to investors as planned** unless the owner reopens that decision.

| Item | Why it conflicts |
|---|---|
| Lending | Nodbusiness would provide or hold funds; needs a licence |
| Insurance | Regulated financial service; needs a licence or a licensed partner |
| "Nodbusiness Pay" (own payment network) | Would move or hold customers' money |
| A wallet with real money, platform checkout for orders, escrow | Retired or rejected on 2026-10-16 |

---

## What we watch every week

| Measure | Where it comes from |
|---|---|
| Weekly transacting pairs (North Star) | Orders that reached `completed`, distinct buyer and seller |
| Orders placed, and the share confirmed as paid | `orders` status |
| Websites published, and sellers with at least one product | `showrooms`, `products` |
| Paying businesses, and renewals | `subscription_payments` |
| Uptime, response time, errors | [Monitoring](../operations/MONITORING.md) |

"GMV" here means the value of orders sellers confirmed as paid. It is not money Nodbusiness receives.
