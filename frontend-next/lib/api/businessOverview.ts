/** My business: the owner's businesses and what waits for them (backend/services/businessOverview.ts). */
import client from '@/lib/api/client';

export const TODO_NAMES = ['payments', 'requests', 'to_complete', 'bookings'] as const;
export type TodoName = (typeof TODO_NAMES)[number];
/** What Orders can be filtered by: one of the lists above, or everything that needs an answer now. */
export const ORDER_FILTERS = [...TODO_NAMES, 'waiting'] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];
export type TodoCounts = Record<TodoName, number>;

export interface BusinessOverviewItem {
  id: string;
  name: string;
  logo_url: string | null;
  theme_color: string | null;
  category: string | null;
  main_category: string | null;
  type: string | null;
  visibility: 'public' | 'private';
  website: { id: string; slug: string | null; section_types: string[] } | null;
  website_state: 'no_website' | 'draft' | 'live' | 'members_only' | 'hidden' | 'taken_down';
  plan: { tier: string; active: boolean; ends_at: string | null };
  /** Customers can see the business at all; without it a business story is refused. Missing from an older API. */
  live?: boolean;
  /** The business has a place on the map. Missing from an older API. */
  on_map?: boolean;
  /** What the owner has filled in, for their checklist. Missing from an older API. */
  readiness?: {
    seller_kind: 'registered' | 'individual' | null;
    legal_name: boolean; tin: boolean; phone: boolean; hours: boolean; return_policy: boolean;
    license: 'missing' | 'no_date' | 'valid' | 'ends_soon' | 'expired';
  };
  todo: TodoCounts;
  out_of_stock: number;
}

export interface BusinessOverview {
  generated_at: string;
  businesses: BusinessOverviewItem[];
  /** The seller's orders that belong to no business. */
  other_orders: TodoCounts;
  /** Everything on the owner's product list. Missing from an older API. */
  products?: number;
}

/** Throws when it cannot be loaded, so a page never shows "nothing to do" instead. */
export async function fetchBusinessOverview(): Promise<BusinessOverview> {
  const { data } = await client.get<BusinessOverview>('/api/businesses/mine/overview');
  // An answer without the lists counts as a failure: the page then offers a retry instead of breaking.
  if (!Array.isArray(data?.businesses) || !data.other_orders) throw new Error('unexpected business overview');
  return data;
}

/** What needs an answer now. A booking still to come is information, not a task. */
export function urgentCount(todo: TodoCounts): number {
  return todo.payments + todo.requests + todo.to_complete;
}

/** Orders, showing exactly the orders a count on My business stands for. */
export function todoOrdersHref(name: OrderFilter, businessId?: string): string {
  const q = new URLSearchParams({ tab: 'selling', todo: name, ...(businessId ? { business: businessId } : {}) });
  return `/orders?${q.toString()}`;
}
