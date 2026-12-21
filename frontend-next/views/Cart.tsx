
'use client';
import Link from 'next/link';
import SafeImage from '@/components/ui/SafeImage';
import React, { useMemo, useState } from "react";
import { useCart } from "@/lib/CartContext";
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight, ShoppingBag } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import PurchaseModal from "@/components/checkout/PurchaseModal";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import ErrorBoundary from '@/components/ErrorBoundary';
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ErrorState from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';

type CartRow = { id: string; product_id: string; title: string; price: string; currency?: string; quantity: number; seller_id: string; business_id?: string | null; shop_name?: string | null; images?: string; stock?: number | null };
type CartGroup = { key: string; name: string | null; items: CartRow[] };

/** One group per shop (business, else seller), in the order items were added. */
function groupByShop(items: CartRow[]): CartGroup[] {
  const groups = new Map<string, CartGroup>();
  for (const item of items) {
    const key = item.business_id || `seller:${item.seller_id}`;
    const group = groups.get(key) ?? { key, name: item.shop_name ?? null, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function Cart() {
  const { t } = useTranslation();
  // loaded/loadError: a skeleton until the cart arrives and an error with Retry
  // when it fails, instead of "Your cart is empty" (audit NB-324).
  const { cart, updateQty, removeItem, clearCart, loaded = true, loadError = false, refetch } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);
  const { user } = useAuth();
  // Each seller is paid directly (Nodbusiness never holds funds), so items are
  // checked out one at a time through the Buy view; ordered items leave the cart.
  const [buying, setBuying] = useState<null | { id: string; product_id: string; title: string; price: string; currency?: string; quantity: number; seller_id: string }>(null);

  const { items = [], total = 0 } = cart;
  const multiItemOn = useFeatureFlag('multi-item-checkout', true);
  const [buyingShop, setBuyingShop] = useState<CartGroup | null>(null);
  const groups = useMemo(() => groupByShop(items as CartRow[]), [items]);

  return (
      <div data-page-guide="cart-items" className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-6 h-6 text-primary" />
            <div>
              <h1 className="font-display text-2xl font-bold">{t('cart.title')}</h1>
              <p className="text-sm text-muted-foreground">{t('cart.itemCount', { count: items.length })}</p>
            </div>
          </div>
          {items.length > 0 && (
            <button type="button" onClick={() => setConfirmClear(true)} className="text-xs text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> {t('cart.clearAll')}
            </button>
          )}
        </div>

        {user && !loaded ? (
          <div role="status" aria-label={t('cart.loading')} className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
          </div>
        ) : loadError && items.length === 0 ? (
          <ErrorState message={t('cart.loadFailed')} onRetry={() => { void refetch?.(); }} retryLabel={t('common.retry')} />
        ) : items.length === 0 ? (
          <div className="text-center py-20 bg-card rounded-2xl border border-border/50">
            <ShoppingBag className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
            <h3 className="font-display text-xl font-bold mb-2">{t('cart.empty')}</h3>
            <p className="text-sm text-muted-foreground mb-6">{t('cart.emptySubtitle')}</p>
            <Link href="/marketplace">
              <Button className="rounded-full bg-primary hover:bg-primary-hover">
                {t('cart.browseMarketplace')} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Cart items, grouped by shop: each shop is paid directly, so a shop's
                items can be checked out together as one order (audit F-003). */}
            {groups.map((group) => (
              <section key={group.key} aria-label={group.name ? t('cart.fromShop', { shop: group.name }) : undefined} className="space-y-3">
                {(groups.length > 1 || group.items.length > 1) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h2 className="text-sm font-semibold">{group.name ? t('cart.fromShop', { shop: group.name }) : t('cart.otherItems')}</h2>
                    {multiItemOn && group.items.length > 1 && (
                      <Button size="sm" className="h-9 rounded-full" onClick={() => setBuyingShop(group)}>
                        {t('cart.checkoutShop', { count: group.items.length })}
                      </Button>
                    )}
                  </div>
                )}
            {group.items.map(item => {
              const imgs = (() => { try { return JSON.parse(item.images || "[]"); } catch { return []; } })();
              const lineTotal = parseFloat(item.price) * item.quantity;
              // `stock` is null for unlimited items; otherwise + stops at the stock level.
              const stock = item.stock === null || item.stock === undefined ? null : Number(item.stock);
              const atStockLimit = stock !== null && item.quantity >= stock;
              return (
                <div key={item.id} className="bg-card rounded-2xl border border-border/50 p-4 flex gap-4">
                  {/* Thumbnail */}
                  <Link href={`/products/${item.product_id}`} className="w-20 h-20 rounded-xl overflow-hidden bg-secondary/30 shrink-0 relative">
                    {imgs[0] ? (
                      <SafeImage src={imgs[0]} alt={item.title} className="object-cover" sizes="80px" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><ShoppingBag className="w-6 h-6 text-muted-foreground/30" /></div>
                    )}
                  </Link>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <Link href={`/products/${item.product_id}`} className="font-semibold text-sm truncate block hover:underline">{item.title}</Link>
                    <p className="text-xs text-muted-foreground mt-0.5">{parseFloat(item.price).toLocaleString()} {item.currency || "ETB"} each</p>

                    {/* Qty controls */}
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.title}`}
                        onClick={() => void Promise.resolve(item.quantity > 1 ? updateQty(item.id, item.quantity - 1) : removeItem(item.id)).catch(() => {})}
                        className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center hover:bg-secondary/80 transition-colors"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold" aria-live="polite">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.title}`}
                        disabled={atStockLimit}
                        onClick={() => void Promise.resolve(updateQty(item.id, item.quantity + 1)).catch(() => {})}
                        className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center hover:bg-secondary/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      {atStockLimit && <span className="text-xs text-muted-foreground">{t('cart.onlyInStock', { count: stock ?? 0 })}</span>}
                      <button
                        type="button"
                        aria-label={`Remove ${item.title} from cart`}
                        onClick={() => void Promise.resolve(removeItem(item.id)).catch(() => {})}
                        className="ml-auto w-9 h-9 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Line total */}
                  <div className="text-right shrink-0 flex flex-col items-end gap-2">
                    <div>
                      <p className="font-bold text-primary">{lineTotal.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">{item.currency || "ETB"}</p>
                    </div>
                    <Button size="sm" className="h-8 rounded-full" onClick={() => setBuying(item)}>Buy</Button>
                  </div>
                </div>
              );
            })}
              </section>
            ))}

            {/* Order Summary */}
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h2 className="font-semibold mb-3">{t('cart.orderSummary')}</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>{t('cart.subtotal', { count: items.length })}</span>
                  <span>{total.toLocaleString()} ETB</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{t('cart.delivery')}</span>
                  <span className="text-success">{t('cart.deliveryNote')}</span>
                </div>
                <div className="border-t border-border/50 pt-2 mt-2 flex justify-between font-bold text-base">
                  <span>{t('cart.total')}</span>
                  <span className="text-primary">{total.toLocaleString()} ETB</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-4">{t('cart.payNote')}</p>
            </div>
          </div>
        )}
        {buyingShop && (
          <PurchaseModal
            item={{ title: t('cart.checkoutShop', { count: buyingShop.items.length }) }}
            cartItems={buyingShop.items.map((i) => ({ product_id: i.product_id, title: i.title, quantity: i.quantity, price: i.price }))}
            seller={{ user_id: buyingShop.items[0].seller_id, business_name: buyingShop.name ?? undefined }}
            buyer={user ?? undefined}
            onClose={() => setBuyingShop(null)}
            onPurchased={() => { const ordered = buyingShop; for (const i of ordered.items) void Promise.resolve(removeItem(i.id)).catch(() => undefined); }}
          />
        )}
        {buying && (
          <PurchaseModal
            item={{ id: buying.product_id, title: buying.title, price: parseFloat(buying.price), currency: buying.currency || "ETB" }}
            seller={{ user_id: buying.seller_id }}
            buyer={user ?? undefined}
            initialQuantity={buying.quantity}
            onClose={() => setBuying(null)}
            onPurchased={() => { const ordered = buying; void Promise.resolve(removeItem(ordered.id)).catch(() => undefined); }}
          />
        )}
        <ConfirmDialog
          open={confirmClear}
          onOpenChange={setConfirmClear}
          title={t('cart.clearConfirmTitle')}
          description={t('cart.clearConfirmBody', { count: items.length })}
          confirmLabel={t('cart.clearAll')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => Promise.resolve(clearCart()).catch(() => undefined)}
        />
      </div>
  );
}

export default function CartPage() {
  return <ErrorBoundary><Cart /></ErrorBoundary>;
}
