# frontend-next/views/BusinessInventory

<!-- AUTO-STUB  2026-08-30 — curate narrative below -->

## 1. What is this?

**Screen component (view layer).** The owner's **Products** page: list, search, add, edit, scan and bulk import.

Size: roughly 285 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~285
- API references:
  - `/api/client`
  - `/api/products`
  - `/api/products/bulk-import`

- **Add a product** and each product's row open the product form for the business in the address, and return here after
  saving (29 Dec 2026). Test: `test/business/myBusiness.test.tsx`.

## 4. What does it touch?

**Source:** `frontend-next/views/BusinessInventory.tsx`
