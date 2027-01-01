# frontend-next/lib/orderStatusText

## 1. What is this?

**Shared frontend library.** `orderStatusText(t, status)` gives an order's status as one short word for a chat card, in the person's language.

## 2. Why does it exist?

The chat's order cards showed the raw database word (`awaiting_payment`) in English.

## 3. What does it do?

Uses `orders.status.<status>`. `requested` has its own word (`messages.requested`), because the Orders page's text for it is a sentence.
A status without a translation is shown tidied up ("Out for delivery").

## 4. What does it touch?

**Used by:** `components/messaging/ContextCard.tsx`, `components/messaging/OrderUpdateBubble.tsx`

**Source:** `frontend-next/lib/orderStatusText.ts`
