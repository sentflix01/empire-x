# frontend-next/components/showroom/LiveLocationSection

<!-- AUTO-STUB  2026-08-29 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 291 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Shows a business's live location on its site. The owner's **Share** button sends the device position with this section's `business_id` to `POST /api/locations/update`, so the position goes to this business and not another the owner also runs (audit NB-531).

Extracted facts (auto):
- Lines: ~291
- API references:
  - `/api/locations/${businessId}`
  - `/api/locations/update`

## 4. What does it touch?

**Source:** `frontend-next/components/showroom/LiveLocationSection.tsx`
