# Empty States — Audit

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../../product/ROADMAP.md) and [decisions](../../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


## What Is an Empty State?

When a user visits a page that has no data yet — no posts in feed, no products listed, no messages, no orders — they see an empty state. This is one of the highest-impact UX moments in any app. It's an opportunity to guide the user toward their first action, not show them a blank screen.

## Global Standard Empty State Structure

```text
[Illustration or Icon]
[Primary Message]        ← What is empty, in plain language
[Secondary Message]      ← Why it might be empty + what to do
[CTA Button]             ← The single action that fixes the emptiness
```

---

## Current State Audit

| Page | Empty State Exists | Has CTA | Notes |
|------|--------------------|---------|-------|
| Feed (no posts yet) | Unknown | Unknown | New users see this immediately |
| Marketplace (no products) | Unknown | Unknown | Critical — no products = no commerce |
| Tasks (no tasks) | Unknown | Unknown | |
| Messages (no conversations) | Unknown | Unknown | |
| Notifications (none) | Unknown | Unknown | |
| Orders (no orders) | Unknown | Unknown | |
| Bookmarks (nothing saved) | Unknown | Unknown | |
| Search (no results) | Unknown | Unknown | "No results for X" |
| Jobs (no jobs posted) | Unknown | Unknown | |
| Events (no events) | Unknown | Unknown | |
| Courses (no courses) | Unknown | Unknown | |
| Cart (empty cart) | Unknown | Unknown | |
| Wishlist (nothing wishlisted) | Unknown | Unknown | |
| Friends (no friends yet) | Unknown | Unknown | |
| Wallet (no transactions) | Unknown | Unknown | |

---

## Target: Empty State Per Page

| Page | Message | CTA |
|------|---------|-----|
| Feed | "Nothing here yet. Follow people or post something!" | "Find people to follow" |
| Marketplace | "No products listed yet. Be the first to sell!" | "List a product" |
| Tasks | "No open tasks right now. Post what you need help with." | "Post a task" |
| Messages | "No conversations yet. Start chatting!" | "Find someone to message" |
| Notifications | "You're all caught up! No new notifications." | — (no CTA needed) |
| Orders | "No orders yet. Browse the marketplace!" | "Browse marketplace" |
| Bookmarks | "Nothing saved yet. Bookmark posts and products to find them here." | "Browse feed" |
| Search (no results) | "No results for '[query]'. Try different keywords." | "Clear search" |
| Jobs | "No jobs posted yet. Hire your next team member." | "Post a job" |
| Events | "No upcoming events. Create one and bring people together." | "Create event" |
| Courses | "No courses yet. Share your knowledge!" | "Create a course" |
| Cart | "Your cart is empty. Browse the marketplace!" | "Shop now" |
| Friends | "No friends yet. Discover people near you." | "Find friends" |
| Wallet | "No transactions yet. Top up your wallet to get started." | "Top up wallet" |
