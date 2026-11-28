'use client';
/**
 * OrderBreakdown — what a direct order is made of: line items, the chosen
 * option, the discount and the delivery choice (Business & Commerce audit
 * 2026-11-27). Orders from before these existed show nothing extra.
 *
 * `items` may be passed (the private order page has them); otherwise a cart
 * order loads them on demand from GET /api/direct-orders/:id/items.
 */
import React, { useState } from 'react';
import client from '@/lib/api/client';

export interface BreakdownOrder {
  id: string; currency?: string | null;
  item_count?: number | null; variant_label?: string | null;
  subtotal?: string | number | null; discount_amount?: string | number | null; coupon_code?: string | null;
  delivery_method?: 'pickup' | 'delivery' | null; delivery_zone_name?: string | null; delivery_fee?: string | number | null;
}
export interface BreakdownItem { title: string; variant_label?: string | null; quantity: number; line_total: number | string }

const n = (v: unknown) => Number(v ?? 0);
const fmt = (v: unknown) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function OrderBreakdown({ order, items: given, loadItems = false }: { order: BreakdownOrder; items?: BreakdownItem[]; loadItems?: boolean }) {
  const [items, setItems] = useState<BreakdownItem[] | null>(given ?? null);
  const [open, setOpen] = useState(false);
  const cur = order.currency ?? 'ETB';
  const multi = n(order.item_count) > 1;
  const hasMoney = n(order.discount_amount) > 0 || !!order.delivery_method;
  if (!multi && !order.variant_label && !hasMoney && !(given && given.length > 1)) return null;

  const showItems = async () => {
    setOpen((v) => !v);
    if (items || !loadItems) return;
    try {
      const { data } = await client.get<{ items: BreakdownItem[] }>(`/api/direct-orders/${encodeURIComponent(order.id)}/items`);
      setItems(data.items);
    } catch { setItems([]); }
  };

  return (
    <div className="space-y-1 text-xs text-muted-foreground" data-testid="order-breakdown">
      {order.variant_label && !multi && <p>Option: {order.variant_label}</p>}
      {multi && (given || loadItems) && (
        given ? null : (
          <button type="button" onClick={showItems} className="underline underline-offset-2" aria-expanded={open}>
            {open ? 'Hide items' : `Show ${order.item_count} items`}
          </button>
        )
      )}
      {(given || open) && items && items.length > 0 && (
        <ul className="space-y-0.5">
          {items.map((i, k) => (
            <li key={k} className="flex justify-between gap-2">
              <span>{i.quantity}× {i.title}{i.variant_label ? ` (${i.variant_label})` : ''}</span>
              <span>{fmt(i.line_total)} {cur}</span>
            </li>
          ))}
        </ul>
      )}
      {hasMoney && order.subtotal != null && <p className="flex justify-between gap-2"><span>Items</span><span>{fmt(order.subtotal)} {cur}</span></p>}
      {n(order.discount_amount) > 0 && <p className="flex justify-between gap-2 text-success"><span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span><span>−{fmt(order.discount_amount)} {cur}</span></p>}
      {order.delivery_method === 'pickup' && <p className="flex justify-between gap-2"><span>Pickup</span><span>Free</span></p>}
      {order.delivery_method === 'delivery' && <p className="flex justify-between gap-2"><span>Delivery{order.delivery_zone_name ? ` to ${order.delivery_zone_name}` : ''}</span><span>{n(order.delivery_fee) > 0 ? `${fmt(order.delivery_fee)} ${cur}` : 'Free'}</span></p>}
    </div>
  );
}
