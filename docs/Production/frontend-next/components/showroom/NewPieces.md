# frontend-next/components/showroom/NewPieces

<!-- AUTO-STUB  2026-10-17 — curate narrative below -->

## 1. What is this?

**React component.** Website pieces for local businesses: How to pay me,
Opening hours, Menu and Today's offer, rendered by SectionRenderer on the
published site and in Studio's preview.

## 2. Why does it exist?

Food, shop and service businesses asked for the information customers ask
most: how to pay, when they are open, what is on the menu, and today's offer.

## 3. What does it do?

- **Opening hours** (`OpeningHoursSection`): the week, today's row in bold and
  an "Open now" / "Closed now" badge, in the business's time zone
  (`lib/openingHours`). Today and the badge depend on the time, so they appear
  only after the page mounts and refresh every minute: the server's HTML and
  the browser's first render are identical. (Before 21 Dec 2026 they were
  computed during render, which caused a hydration error when the server's day
  differed from the visitor's; found while recording the owner video.)

Extracted facts (auto):
- Lines: ~210
- API references:
  - `/api/client`
  - `/api/businesses/${businessId}/checkout-info`

## 4. What does it touch?

**Source:** `frontend-next/components/showroom/NewPieces.tsx`
