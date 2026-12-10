/**
 * What "Buy Now" does on a website card (Products/Items, Services, Pricing
 * Plans, template services and packages):
 *   - linked to a catalogue product (`product_id`, set in Showroom Studio):
 *     buy that product (its real price and stock; the popup reloads it);
 *   - not linked but priced: Request to order (the seller sets the price);
 *   - neither, or "Get Quote": no Buy button.
 *
 * Agriculture & Farming audit F-002 to F-006, F-009: an item sold by a unit
 * carries its selling options (`farm`) into the request dialog; an item that is
 * sold out, asks first or is an export lot has no Buy button (the card offers
 * a question, a sample or an offer instead). The server applies the same rules.
 */
import { itemRules, type FarmItem } from "./agriculture";

export interface SectionItem extends FarmItem {
  name?: string;
  title?: string;
  desc?: string;
  description?: string;
  price?: string | number;
  cta?: string;
  product_id?: string;
  /** Tiles and flooring: m² one box covers (Construction & Trade audit F-010). */
  boxCoverage?: string | number;
}

export interface BuyPayload {
  id?: string;
  title: string;
  description?: string;
  price: number;
  currency: string;
  /** The price as written on the card (requests only). */
  listed_price?: string;
  /** The item's selling options (requests only): unit, minimum, season, repeat. */
  farm?: FarmItem;
}

/** Why a website item has no Buy button, if it is one of the farm cases. */
export function farmNoBuy(item: FarmItem): 'soldout' | 'askFirst' | 'exportLot' | null {
  const r = itemRules(item);
  return r.exportLot ? 'exportLot' : r.askFirst ? 'askFirst' : r.availability === 'soldout' ? 'soldout' : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isGetQuote(item: SectionItem): boolean {
  return item.price === 'Get Quote' || (!item.price && item.cta === 'Get Quote');
}

export function sectionItemBuyPayload(item: SectionItem, fallbackTitle = 'Item'): BuyPayload | null {
  const title = item.name || item.title || fallbackTitle;
  const description = item.desc || item.description;
  const priceText = item.price === undefined || item.price === null ? '' : String(item.price).trim();
  const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
  if (typeof item.product_id === 'string' && UUID.test(item.product_id)) {
    return { id: item.product_id, title, description, price, currency: 'ETB' };
  }
  // A price without a number ("Free", "Included") is information, not something to order (audit 2026-11-14).
  if (!priceText || isGetQuote(item) || !/\d/.test(priceText)) return null;
  if (farmNoBuy(item)) return null;
  const r = itemRules(item);
  const farm: FarmItem | undefined = r.unit || r.repeatable || r.availability !== 'now'
    ? { unit: item.unit, minOrder: item.minOrder, availability: item.availability, availableFrom: item.availableFrom, repeatable: item.repeatable }
    : undefined;
  return { title, description, price, currency: 'ETB', listed_price: priceText, ...(farm ? { farm } : {}) };
}

/**
 * A pricing plan or package (Professional Services audit F-004): the request
 * keeps the period the card shows ("3,000 ETB/month"), so the owner prices
 * the package the visitor saw.
 */
export function planBuyPayload(plan: SectionItem & { period?: string }): BuyPayload | null {
  const buy = sectionItemBuyPayload(plan, 'Plan');
  const period = typeof plan.period === 'string' ? plan.period.trim() : '';
  if (!buy?.listed_price || !period) return buy;
  return { ...buy, listed_price: period.startsWith('/') ? `${buy.listed_price}${period}` : `${buy.listed_price} ${period}` };
}
