import { itemChoiceLists, type ChoiceList } from '@/lib/itemChoices';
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
 * a question, a sample or an offer instead), even when it is linked to a
 * catalogue product. Each rule applies only while its flag is on, as on the
 * server; with a flag off the item is ordered as before.
 */
import { ALL_FARM_FLAGS, itemRules, type FarmFlags, type FarmItem } from "./agriculture";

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
  /** Up to two choice lists (reference-sites review, Dec 2026). */
  optionsLabel?: string; options?: string; options2Label?: string; options2?: string;
  /** Price per value of the first choice list (owner decision 11 Dec 2026). */
  optionPrices?: Record<string, string>;
  /** A photo of the product or service (reference-sites review, Dec 2026). */
  photo?: string;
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
  /** Sizes, colours or other choices the buyer picks (requests only). */
  choices?: ChoiceList[];
}

/** Why a website item has no Buy button, if it is one of the farm cases. */
export function farmNoBuy(item: FarmItem, flags: FarmFlags = ALL_FARM_FLAGS): 'soldout' | 'askFirst' | 'exportLot' | null {
  const r = itemRules(item);
  if (flags.lots && r.exportLot) return 'exportLot';
  if (flags.units && r.askFirst) return 'askFirst';
  if (flags.units && r.availability === 'soldout') return 'soldout';
  return null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isGetQuote(item: SectionItem): boolean {
  return item.price === 'Get Quote' || (!item.price && item.cta === 'Get Quote');
}

export function sectionItemBuyPayload(item: SectionItem, fallbackTitle = 'Item', flags: FarmFlags = ALL_FARM_FLAGS): BuyPayload | null {
  const title = item.name || item.title || fallbackTitle;
  const description = item.desc || item.description;
  const priceText = item.price === undefined || item.price === null ? '' : String(item.price).trim();
  const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
  // Sold out, "Ask before buying" and export lots have no Buy, also when linked to a product (review 2026-12-10).
  if (farmNoBuy(item, flags)) return null;
  if (typeof item.product_id === 'string' && UUID.test(item.product_id)) {
    return { id: item.product_id, title, description, price, currency: 'ETB' };
  }
  // A price without a number ("Free", "Included") is information, not something to order (audit 2026-11-14),
  // unless the owner priced each size (price per size, 11 Dec 2026): then the lowest size price stands in.
  const sizePrices = Object.values(itemChoiceLists(item as Record<string, unknown>)[0]?.prices ?? {}).filter((p) => /\d/.test(p));
  const hasPrice = !!priceText && /\d/.test(priceText);
  if (isGetQuote(item) || (!hasPrice && !sizePrices.length)) return null;
  const r = itemRules(item);
  const sell = flags.units && (!!r.unit || r.availability !== 'now');
  const repeat = flags.repeats && r.repeatable;
  const farm: FarmItem | undefined = sell || repeat
    ? { ...(sell ? { unit: item.unit, minOrder: item.minOrder, availability: item.availability, availableFrom: item.availableFrom } : {}), ...(repeat ? { repeatable: true } : {}) }
    : undefined;
  const choices = itemChoiceLists(item as Record<string, unknown>);
  const fromPrice = hasPrice ? price : Math.min(...sizePrices.map((p) => parseFloat(p.replace(/[^0-9.]/g, '')) || 0));
  return { title, description, price: fromPrice, currency: 'ETB', listed_price: hasPrice ? priceText : '', ...(farm ? { farm } : {}), ...(choices.length ? { choices } : {}) };
}

/**
 * The text shown after a plan's price: "/month" joins directly
 * ("3,000 ETB/month"); words get a space ("25,000 ETB per year"). Owners may
 * type either, so every place that shows a plan uses this.
 */
export function periodSuffix(period: unknown): string {
  const p = typeof period === 'string' ? period.trim() : '';
  if (!p) return '';
  return p.startsWith('/') ? p : ` ${p}`;
}

/**
 * A pricing plan or package (Professional Services audit F-004): the request
 * keeps the period the card shows ("3,000 ETB/month"), so the owner prices
 * the package the visitor saw.
 */
export function planBuyPayload(plan: SectionItem & { period?: string }, flags: FarmFlags = ALL_FARM_FLAGS): BuyPayload | null {
  const buy = sectionItemBuyPayload(plan, 'Plan', flags);
  const suffix = periodSuffix(plan.period);
  if (!buy?.listed_price || !suffix) return buy;
  return { ...buy, listed_price: `${buy.listed_price}${suffix}` };
}
