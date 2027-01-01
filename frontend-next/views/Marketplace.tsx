'use client';
import Link from 'next/link';
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import client from "@/lib/api/client";
import { Search, Plus, ShoppingBag, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "react-i18next";
import { tx } from "@/lib/tx";
import { toast } from "sonner";
import ErrorBoundary from '@/components/ErrorBoundary';
import { useAuth } from '@/lib/AuthContext';
import ProductCard from '@/components/marketplace/ProductCard';

function ProductSkeleton() {
  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <Skeleton className="aspect-square w-full" />
      <div className="p-3 space-y-2">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

const ALL_CATEGORIES = 'All';
/** Stored category values (products.category); labels come from marketplace.categories.*. */
const MARKETPLACE_CATEGORIES = [ALL_CATEGORIES, 'Electronics', 'Fashion', 'Food', 'Services', 'Handmade', 'Beauty', 'Home', 'Other'];

/** First page of listings fetched on the server (app/(app)/marketplace/page.tsx). */
export interface MarketplaceInitialPage { products: MarketProduct[]; next_cursor: string | null }

function Marketplace({ initialPage = null }: { initialPage?: MarketplaceInitialPage | null }) {
  const { t } = useTranslation();
  // Only a business can sell, so someone signed in without one is not offered it. Nobody sees it until we know.
  const { user, authChecked } = useAuth();
  const canList = authChecked && user?.has_business !== false;
  const searchParams = useSearchParams();
  const paymentResult = searchParams?.get('payment');
  // Filter by the stored (English) category value; show the translated label.
  // Comparing translated labels hid every product in Amharic until "All" was
  // tapped, and made every category filter empty (QA audit 2026-11-22).
  const CATEGORIES = MARKETPLACE_CATEGORIES.map((value) => ({ value, label: t(`marketplace.categories.${value.toLowerCase()}`) }));
  // Server-fetched listings render at once (real HTML for search engines and
  // slow connections); the browser then refreshes them without a spinner.
  const [products, setProducts] = useState<MarketProduct[]>(initialPage?.products ?? []);
  const [loading, setLoading] = useState(!initialPage);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(initialPage ? Boolean(initialPage.next_cursor) : true);
  const quietFirstRefresh = useRef(Boolean(initialPage));
  const initialCursor = useRef(initialPage?.next_cursor ?? null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const [paymentBanner, setPaymentBanner] = useState<"success"|"failed"|"cancelled"|null>(null);
  const obsRef = useRef<IntersectionObserver | null>(null);
  const cursorRef = useRef<string | null>(initialPage?.next_cursor ?? null);
  const PAGE_SIZE = 24;

  const loadProducts = useCallback(async (reset = false) => {
    const quiet = reset && quietFirstRefresh.current;
    quietFirstRefresh.current = false;
    if (reset) { if (!quiet) setLoading(true); cursorRef.current = null; setHasMore(true); }
    try {
      const { data } = await client.get('/api/products', {
        params: { status: 'active', sort: '-created_at', limit: PAGE_SIZE, ...(reset || !cursorRef.current ? {} : { cursor: cursorRef.current }) }
      });
      const rows: MarketProduct[] = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
      cursorRef.current = typeof data?.next_cursor === 'string' ? data.next_cursor : null;
      setProducts(reset ? rows : prev => {
        const seen = new Set(prev.map(p => p.id));
        return [...prev, ...rows.filter(p => !seen.has(p.id))];
      });
      setHasMore(!!cursorRef.current);
    } catch {
      if (quiet) {
        // Keep the server-rendered listings; only the refresh failed.
        cursorRef.current = initialCursor.current;
        setHasMore(Boolean(cursorRef.current));
        return;
      }
      if (reset) setProducts([]);
      setHasMore(false);
      toast.error(tx('marketplace.loadFailed', 'Could not load marketplace products. Refresh to try again.'));
    }
    if (reset) setLoading(false);
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await loadProducts(false);
    setLoadingMore(false);
  }, [loadingMore, hasMore, loadProducts]);

  useEffect(() => {
    loadProducts(true);
    if (paymentResult === "success") {
      setPaymentBanner("success");
      toast.success(tx('marketplace.payment.toastSuccess', 'Payment confirmed! Your order has been placed.'));
      window.history.replaceState({}, '', '/marketplace');
    } else if (paymentResult === "cancelled") {
      setPaymentBanner("cancelled");
      toast.info(tx('marketplace.payment.toastCancelled', 'Checkout cancelled — you were not charged.'));
      window.history.replaceState({}, '', '/marketplace');
    } else if (paymentResult === "failed") {
      setPaymentBanner("failed");
      toast.error(tx('marketplace.payment.toastFailed', 'Payment was not completed. Please try again.'));
      window.history.replaceState({}, '', '/marketplace');
    }
  }, [loadProducts, paymentResult]);

  // Infinite scroll sentinel — use a callback ref so the observer is attached
  // the moment the sentinel element mounts (which happens after loading=false).
  // A plain useRef + [] effect misses the element because it mounts after the
  // first render when loading=true, by which time the [] effect has already run.
  const loadMoreRef = useRef(loadMore);
  useEffect(() => { loadMoreRef.current = loadMore; }, [loadMore]);
  const sentinelCallbackRef = useCallback((el: HTMLDivElement | null) => {
    if (obsRef.current) { obsRef.current.disconnect(); obsRef.current = null; }
    if (!el) return;
    const obs = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) void loadMoreRef.current(); },
      { rootMargin: '400px' }
    );
    obs.observe(el);
    obsRef.current = obs;
  }, []); // stable — observer recreated only when element mounts/unmounts

  const filtered = products.filter(p => {
    const matchSearch = !search || p.title?.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === ALL_CATEGORIES || p.category?.toLowerCase() === category.toLowerCase();
    return matchSearch && matchCat;
  });

  const parseImages = (img: string | null | undefined): string[] => {
    if (!img) return [];
    const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
    const normalise = (url: string) =>
      url && url.startsWith('/') ? `${API_BASE}${url}` : url;
    try {
      const arr = JSON.parse(img);
      return Array.isArray(arr) ? arr.map(normalise) : [normalise(img)];
    } catch {
      return img ? [normalise(img)] : [];
    }
  };

  return (
      <div className="max-w-4xl mx-auto">

        {/* Payment return banner (Chapa / Stripe — provider-neutral) */}
        {paymentBanner === "success" && (
          <div className="mb-4 flex items-center gap-3 p-4 rounded-2xl bg-success-subtle border border-success/30 text-success-subtle-foreground">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-success" />
            <div>
              <p className="font-semibold text-sm">{t('marketplace.payment.successTitle')}</p>
              <p className="text-xs text-success">{t('marketplace.payment.successText')}</p>
            </div>
            <button type="button" onClick={() => setPaymentBanner(null)} aria-label={t('common.close')} className="ml-auto text-success hover:text-success">✕</button>
          </div>
        )}
        {paymentBanner === "cancelled" && (
          <div className="mb-4 flex items-center gap-3 p-4 rounded-2xl bg-primary-subtle border border-primary/30 text-primary-subtle-foreground">
            <XCircle className="w-5 h-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-sm">{t('marketplace.payment.cancelledTitle')}</p>
              <p className="text-xs text-primary">{t('marketplace.payment.cancelledText')}</p>
            </div>
            <button type="button" onClick={() => setPaymentBanner(null)} aria-label={t('common.close')} className="ml-auto text-primary hover:text-primary">✕</button>
          </div>
        )}
        {paymentBanner === "failed" && (
          <div className="mb-4 flex items-center gap-3 p-4 rounded-2xl bg-destructive-subtle border border-destructive/30 text-destructive-subtle-foreground">
            <XCircle className="w-5 h-5 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold text-sm">{t('marketplace.payment.failedTitle')}</p>
              <p className="text-xs text-destructive">{t('marketplace.payment.failedText')}</p>
            </div>
            <button type="button" onClick={() => setPaymentBanner(null)} aria-label={t('common.close')} className="ml-auto text-destructive hover:text-destructive">✕</button>
          </div>
        )}

      <div data-page-guide="marketplace-heading" className="flex items-start justify-between mb-6 gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold">{t('marketplace.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('marketplace.subtitle')}</p>
          </div>
          {canList && <Link href="/products/create" className="shrink-0">
            <Button size="sm" className="rounded-full bg-primary hover:bg-primary-hover">
              <Plus className="w-4 h-4 mr-1" /> {t('marketplace.listProduct')}
            </Button>
          </Link>}
        </div>

        {/* Search */}
        <div data-page-guide="marketplace-search" className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)}
            placeholder={t('marketplace.search')} className="pl-9 rounded-full bg-card border-border/50" />
        </div>

        {/* Categories */}
        <div data-page-guide="marketplace-categories" className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hide">
          {CATEGORIES.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategory(c.value)}
              aria-pressed={category === c.value}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                category === c.value
                  ? "bg-primary text-white"
                  : "bg-card border border-border/50 text-muted-foreground hover:bg-secondary"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => <ProductSkeleton key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <ShoppingBag className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold">{t('marketplace.noProducts')}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t('marketplace.beFirst')}</p>
          </div>
        ) : (
          <>
          <div data-page-guide="marketplace-products" className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {filtered.map(product => {
              const images = parseImages(product.images);
              return (
                <ProductCard key={product.id} product={product} images={images} />
              );
            })}
          </div>
          {/* Infinite scroll sentinel — only when not filtering locally */}
          {!search && category === ALL_CATEGORIES && (
            <>
              <div ref={sentinelCallbackRef} className="h-4" />
              {loadingMore && (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
              {!hasMore && products.length > 0 && (
                <p className="text-center text-xs text-muted-foreground py-4">{t('marketplace.allLoaded')}</p>
              )}
            </>
          )}
          </>
        )}
      </div>
  );
}

/** A product as the marketplace lists it (/api/products). */
type MarketProduct = React.ComponentProps<typeof ProductCard>['product'] & { category?: string | null };

export default function MarketplacePage({ initialPage = null }: { initialPage?: MarketplaceInitialPage | null }) {
  return <ErrorBoundary><Marketplace initialPage={initialPage} /></ErrorBoundary>;
}
