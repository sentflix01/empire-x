# frontend-next/views/Orders.tsx

## 1. What is this?

**Screen component (view layer).** Order history for buyer and seller roles with status badges and timeline links into delivery tracking.

Size: roughly 588 lines of source.

## 2. Why does it exist?

Order history for buyer and seller roles with status badges and timeline links into delivery tracking.

## 3. What does it do?

Implements the behavior described above as an interactive client-side module:
data flows through `api/client.ts` (silent token refresh), errors surface via
sonner toasts, and auth failures are handled globally by interceptors.

- Opens on **My Sales**; someone who sells nothing gets **My Purchases**
  instead, also when the address names an order.
- An order link, `/orders?order=<id>` (from an order card in a chat), scrolls
  to that order and opens its details (with delivery tracking) once the list
  has loaded, switching to My Purchases when the order is not a sale. Test:
  `test/orders/orderLinkBuyer.test.tsx` (fixed 14 Dec 2026).

- `?tab=selling&business=<id>` shows one business's sales and names it. With sales of several businesses in the list,
  each order says whose it is (28 Dec 2026). Test: `test/business/myBusiness.test.tsx`.

## 4. What does it touch?

**API endpoints:**
- `/api/entities`
- `/api/client`
- `/api/delivery/order/${orderId}` (GET)
- `/api/delivery` (POST)
- `/api/returns`
- `/api/returns/${rr.id}`
- `/api/profiles`

**Integrations:** AuthContext (useAuth)

**Source file:** `frontend-next/views/Orders`
