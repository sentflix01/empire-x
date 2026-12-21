# Nodbusiness — Product Requirement Documents (PRDs)

Last updated: 2026-12-21 (PRD-004 and PRD-005 match what shipped; PRD-007 to PRD-011 added: audit NB-133, NB-134)

> A PRD defines what to build and why, before writing any code.
> Engineers, designers, and product managers all work from the same specification.
> Use this template for every new major feature.

---

## PRD Template

```markdown
## PRD: [Feature Name]

**Status:** Draft | Review | Approved | Shipped
**Owner:** [Name]
**Date:** [Month Year]
**Target phase:** Phase 1 / 2 / 3

### Problem
What problem does this feature solve?
Who has this problem? How often? How painful is it?

### Goals
What does success look like?
List 2-3 measurable outcomes.

### Non-Goals
What is explicitly NOT in scope for this version?

### User Stories
As a [role], I want [action], so that [benefit].

### Design
How does it work? Wireframes or flow description.

### Technical Notes
Backend changes needed?
Database changes needed?
New API endpoints?
Feature flag name?

### Success Metrics
How will we know this worked?
What do we measure at 30 days?

### Open Questions
What still needs to be decided?
```

---

## PRD-001: Nearby Marketplace Map

**Status:** Shipped  
**Target phase:** Phase 1

### Problem
Users in Addis Ababa can't easily discover products, businesses, and services that are physically nearby. They have to search by text and have no sense of proximity.

### Goals
- Users can find products and businesses within a configurable radius of their location
- 30% of marketplace sessions include a map interaction within 60 days of launch

### Non-Goals
- Turn-by-turn navigation
- Real-time location tracking of users
- Delivery routing

### User Stories
- As a buyer, I want to see products on a map near me, so I can find local sellers
- As a business owner, I want my products to appear on the nearby map, so local customers find me
- As a user, I want to hover a pin and see a quick preview, so I don't have to click every pin

### Technical Notes
- Products and businesses store `latitude` and `longitude` (already in schema); historical task coordinates do not make tasks a launch feature
- Map: React Leaflet with marker clustering (`leaflet.markercluster`)
- ProfilePeek modal opens on marker click
- Dynamic import needed (Leaflet is client-only, uses `window`)

### Success Metrics
- Nearby tab opens > 20% of daily sessions within 30 days
- Map-originated orders > 10% of total orders within 60 days

---

## PRD-002: Showroom Studio

**Status:** Shipped  
**Target phase:** Phase 1

### Problem
Small businesses in Ethiopia have no affordable, easy way to build a professional online presence. Setting up a website requires technical skills most don't have.

### Goals
- A business owner can build a professional showroom in under 30 minutes
- 500 published showrooms within 90 days of launch

### Non-Goals
- Custom domain per showroom (Phase 3)
- Custom CSS editing
- E-commerce checkout directly from showroom (orders go through marketplace)

### User Stories
- As a business owner, I want to choose from a template and add my products and services, so I have a professional online presence
- As a buyer, I want to browse a business's full catalog in one place, so I can see everything they offer

### Technical Notes
- 27 templates across 9 categories (already built)
- Sections: hero, products, services, gallery, contact and more (lib/builderSections.ts). Customer reviews are not a section: every published site shows verified customer reviews, added by the platform (decision 2026-11-14).
- Slug-based URLs: `/showrooms/[id]` or future `/s/my-business`
- Template data in `frontend-next/lib/showroomTemplates.ts`

---

## PRD-003: Real-Time Chat

**Status:** Shipped  
**Target phase:** Phase 1

### Problem
Buyers and sellers need to communicate. Without real-time chat, negotiations happen on WhatsApp (outside the platform), which makes transactions harder to track and secure.

### Goals
- Messages delivered in < 500ms
- Chat is the primary communication channel for marketplace transactions

### Non-Goals
- Voice/video calls (Phase 3)
- End-to-end encryption (Phase 3)
- Message reactions in Phase 1

### Technical Notes
- Socket.IO for real-time delivery
- Messages stored in PostgreSQL for history
- Conversations can be DM, group, or channel type
- Notification emitted on new message if recipient is not in the conversation room

---

## PRD-004: Chapa Payment Integration

**Status:** Shipped, for business plans only (October 2026)
**Target phase:** Phase 2

### What shipped
- Business owners prepay ETB plans through Chapa (`backend/routes/subscriptionsEtb.ts`; PRD-008).
- **Not shipped, by decision:** buyers paying for orders through Chapa. Nodbusiness never holds customers' money
  (decision 2026-10-16); buyers pay the seller directly (PRD-007). The order checkout answers 410, and the
  `chapa_payments` flag now guards only the retired wallet top-up.

The rest of this section is the original request, kept for history. Its goals about buyers' payments no longer apply.

### Problem
Stripe requires international cards. Most Ethiopian users pay with Telebirr, CBE Birr, or local bank transfers. Without local payment options, conversion is low.

### Goals
- Ethiopian users can pay with Telebirr and local bank cards
- Payment success rate for Ethiopian users increases from ~30% to >80%

### Non-Goals
- Replace Stripe (keep for international buyers; deferred product areas do not define launch payment scope)

### Technical Notes
- Chapa API: https://developer.chapa.co
- Route already scaffolded in `backend/routes/orders.ts` (`POST /api/orders/checkout/chapa`, now retired: 410 `PLATFORM_COLLECTION_RETIRED`)
- Feature flag: `chapa_payments`
- New env vars: `CHAPA_SECRET_KEY`

---

## PRD-005: Business Analytics Dashboard

**Status:** Shipped  
**Target phase:** Phase 2

### Problem
Business owners have no visibility into how their showroom and products are performing. They can't make data-driven decisions.

### What shipped
- `/analytics` (`frontend-next/views/BusinessAnalytics.tsx`): revenue, orders by status, views, product saves, recent
  orders, 7-day charts, and a CSV export (the export was a non-goal at first).
- Revenue counts only orders the seller confirmed as paid; **saves**, not likes, because products cannot be liked
  (both decided 2026-11-09).
- Not shipped: cohorts, funnels, and Redis caching of the totals.

### Goals
- Sellers can see their revenue, order volume, and product views in one dashboard
- Dashboard data is < 1 hour delayed

### Non-Goals
- Cohort analysis
- Funnel visualization (Phase 3)
- Export to CSV in Phase 1

### User Stories
- As a seller, I want to see my monthly revenue and order count, so I can track my business growth
- As a seller, I want to see which products get the most views, so I know what to promote

### Technical Notes
- New page: `/analytics`
- Queries: aggregate from `orders`, `products` (view_count), `showrooms` (view_count)
- Charts: Recharts (already installed)
- Consider caching aggregate queries in Redis (invalidate on new order)

---

## PRD-006: Mewacho — Group Money Collection (Deferred)

**Status:** Deferred; historical product proposal only. Not in the active launch app.
**Target phase:** Unscheduled; requires a new product decision and staged re-entry review.

### Problem
Ethiopians regularly collect money together for birthdays, weddings, trips, and charity — but manage it over WhatsApp with no transparency, no payment integration, and no audit trail. Money gets lost, contributions are disputed, and there's no easy way to see the running total.

### Goals (proposed, not active commitments)
- If reprioritized, group admins could collect contributions through an approved payment flow
- Members could review contribution activity and balances
- Admins could request withdrawals with a clear approval workflow

### Proposed non-goals (if reprioritized)
- Payment methods and currencies must be decided during a future product review.
- Recurring reminders and Equb-style rotation are not currently scheduled.

### Proposed user stories (not active commitments)
- As a group creator, I want to set a target amount and invite members via link or QR, so people can join easily
- As a member, I want to contribute money via Stripe and see my contribution appear instantly in the feed
- As any member, I want to see the running total and who has paid, so there's full transparency
- As an admin, I want to request a withdrawal with a destination account, so collected money reaches its purpose
- As any member, I want to download a PDF summary of all contributions and withdrawals

### Technical Notes
- Historical migration/data may remain in the database but is not an active route or API contract.
- Do not drop or reactivate historical tables as part of launch cleanup.
- Before re-entry, audit retained data, payment/webhook ownership, authorization, reconciliation, and migration needs; see [Deferred product areas](POST_LAUNCH_FEATURES.md).

### Success Metrics
- Define a measurable pilot goal and safety/reconciliation criteria before approving a future phase.

---

> **PRD-007 to PRD-011 were written after the features shipped** (2026-12-21), from the code and the decision log. The
> behaviour is fact. The success numbers are first targets, confirmed by the owner on 2026-12-21: nothing measures them yet
> unless stated.

## PRD-007: Direct and Guest Orders

**Status:** Shipped (October 2026)  
**Target phase:** Phase 1

### Problem
Buyers in Ethiopia pay by bank transfer or mobile money, straight to the seller. The app needs to track that payment
without touching the money, also for a visitor who has no account.

### Goals
- Anyone can order from a business website in a few minutes, signed in or not
- Both sides always see the same status, and only the seller can say "paid"

### Non-Goals
- Holding, moving, refunding or guaranteeing money; escrow; a platform fee

### User Stories
- As a guest, I want to order with my name, phone and email, so that I do not need an account
- As a buyer, I want to see how to pay and to attach my receipt, so that the seller can check it
- As a seller, I want to confirm only money I have received, so that I never ship an unpaid order

### How it works
- Request without a price: `requested`, then the seller sets a price. With a price: `awaiting_payment` →
  `payment_reported` ("I've paid") → `paid`, confirmed by the seller → the normal delivery states.
- Not confirmed in **7 days**: `expired`. Either side can also end it as `cancelled` before payment.
- A guest follows the order through a private link; only a hash of its token is stored.
- Code: `backend/routes/directOrders.ts`, `/order/<token>`. Rules: [platform model decisions](../decisions/platform-model-decisions.md) §2.

### Success Metrics
- At least 60% of priced orders reach `paid` within 7 days
- Fewer than 15% of orders end as `expired`
- Median time from `payment_reported` to the seller's answer under 12 hours

---

## PRD-008: Prepaid ETB Plans and Expiry

**Status:** Shipped (October 2026)  
**Target phase:** Phase 1

### Problem
Subscriptions are the only revenue, and Chapa cannot charge automatically every month. Owners must be able to prepay,
be warned in time, and not lose their business by surprise.

### Goals
- An owner can pay for 1, 3, 6 or 12 months in ETB and see the receipt at once
- Nobody loses a business without repeated warnings

### Non-Goals
- Automatic renewal in ETB; a refund for unused time; a free business plan

### User Stories
- As an owner, I want to pay with Telebirr or my bank, so that I do not need an international card
- As an owner, I want to upgrade in the middle of a period and pay only the difference

### How it works
- Normal 100, Premium 500, Pro 1,000 ETB a month; Enterprise by agreement (`backend/lib/subscriptionPlans.ts`).
- A payment counts only after the server checks it with Chapa. An upgrade costs the difference for the days left; a
  downgrade starts when the period ends.
- Reminder 3 days before the end; notices on days 0, 3, 7, 9 and 10 after it. The website is hidden
  after the first 24 hours and the owner keeps access. After the day-10 notice the business is deleted, unless a
  payment is still being checked.
- Decisions 2026-10-16 and 2026-10-17; [Subscriptions](../backend/SUBSCRIPTIONS.md).

### Success Metrics
- At least 70% of plans that end are renewed before day 10
- At least 95% of started checkouts that Chapa confirms show as paid within 5 minutes
- No business deleted without the day-10 notice

---

## PRD-009: Closing or Deleting a Business

**Status:** Shipped (December 2026)  
**Target phase:** Phase 1

### Problem
Owners could not delete a business that had an order, and a business with customers must not vanish without a word.

### Goals
- A business nobody has dealt with can be deleted at once
- Customers of an active business are told 30 days ahead; orders and receipts survive

### Non-Goals
- Refunding the rest of a plan; exporting the business to another platform

### User Stories
- As an owner who made a mistake, I want to delete an empty business, so that I can start again
- As a customer, I want to know that a business is closing, so that I can finish my order

### How it works
- No customer activity: type the name to confirm, and it is gone.
- Otherwise the owner applies with a reason and an announcement. An admin approves (not while orders are open) or
  rejects with a note. Then **30 days**: products come off sale, customers with an account are notified, and the
  website shows a notice.
- Decisions 2026-12-07 and 2026-12-08; code `backend/lib/businessDeletion.ts`.

### Success Metrics
- Every request answered within 3 working days
- No open order at the moment a business is deleted (enforced by the code)

---

## PRD-010: Message Requests, Groups and Channels

**Status:** Shipped (October 2026)  
**Target phase:** Phase 1

### Problem
Buyers and sellers need to talk in the app, but an open inbox invites spam. Businesses also want to reach many
customers at once.

### Goals
- A new buyer can always start a conversation; strangers do not fill the main inbox
- A group or channel works without help from support

### Non-Goals
- Voice and video calls; end-to-end encryption; more than 256 members

### User Stories
- As a seller, I want first messages from strangers in one place, so that I can answer buyers and ignore spam
- As a business, I want a channel where only admins post, so that customers get news without noise

### How it works
- A first message from someone you do not follow waits in **Requests** until you accept or reply. "Who can message me"
  is everyone, followers or nobody. A block stops the chat both ways.
- Groups up to 256 members with admins; in a channel only admins post. Edit within 15 minutes, delete for everyone
  within 24 hours, mute, archive, delete for me.
- Decisions 2026-10-18 and 2026-10-25; code `backend/lib/messaging.ts`.

### Success Metrics
- At least 70% of message requests to businesses answered within 24 hours
- Fewer than 2% of new chats reported or blocked

---

## PRD-011: Verified-Customer Reviews

**Status:** Shipped (November 2026)  
**Target phase:** Phase 1

### Problem
Buyers fear fake sellers, and ratings written by the owner are worth nothing.

### Goals
- Every rating comes from someone who really ordered
- Every published website shows its rating, good or bad

### Non-Goals
- Imported reviews, owner-written testimonials, paid reviews; a public reply by the owner (not built)

### User Stories
- As a buyer, I want to know that a review comes from a real customer
- As a business owner, I want to report an abusive review

### How it works
- **Business:** 1 to 5 stars and up to 1,000 characters, from a buyer with a `completed` order; one per person, editable.
- **Product:** from a buyer whose order for it was paid.
- The reviews block is added to every website by the platform and cannot be removed.
- Health businesses: service only; text about treatment results is refused.
- Anyone can report a review. Hiding one recalculates the average.
- Decisions 2026-11-12, 2026-11-14, 2026-11-23, 2026-11-28.

### Success Metrics
- At least 20% of completed orders get a review within 14 days
- Fewer than 1% of reviews removed after a report

---
