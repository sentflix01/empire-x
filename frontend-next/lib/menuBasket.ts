/**
 * menuBasket.ts — the visitor's basket of dishes on a website menu (Food &
 * Beverage audit F-002). The price shown here is a preview from the menu text;
 * the server always prices the order again from the published menu.
 */
export interface BasketLine { dish: string; group: string; price: number; quantity: number }

/** Same rule as backend/lib/menuOrders.ts plainPrice: "180 ETB" → 180; "From …" or "Get Quote" → null. */
export function plainPrice(text: unknown): number | null {
  const m = /^\s*(?:ETB|Br\.?|birr)?\s*(\d{1,3}(?:,\d{3})*|\d+)(\.\d{1,2})?\s*(?:ETB|Br\.?|birr)?\s*$/i.exec(String(text ?? ''));
  if (!m) return null;
  const n = Number(`${m[1].replace(/,/g, '')}${m[2] ?? ''}`);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const basketCount = (lines: BasketLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const basketTotal = (lines: BasketLine[]) => Math.round(lines.reduce((n, l) => n + l.price * l.quantity, 0) * 100) / 100;

export function addToBasket(lines: BasketLine[], dish: Omit<BasketLine, 'quantity'>, by = 1): BasketLine[] {
  const i = lines.findIndex((l) => l.dish === dish.dish && l.group === dish.group);
  if (i < 0) return by > 0 ? [...lines, { ...dish, quantity: by }] : lines;
  const next = [...lines];
  const quantity = Math.min(100, next[i].quantity + by);
  if (quantity <= 0) next.splice(i, 1); else next[i] = { ...next[i], quantity };
  return next;
}
