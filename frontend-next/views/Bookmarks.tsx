'use client';
import React, { useState, useEffect } from "react";
import Link from 'next/link';
import NextImage from 'next/image';
import client from "@/lib/api/client";
import { Bookmark, ShoppingBag, FileText, Bell, Trash2 } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import ErrorState from "@/components/ui/ErrorState";
import ErrorBoundary from '@/components/ErrorBoundary';
import BookmarkButton from "@/components/ui/BookmarkButton";
import { useAppStore } from "@/store";
import { useAuth } from "@/lib/AuthContext";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { firstImage } from "@/lib/spotlightTiles";
import { formatAmount } from "@/lib/money";

/** GET /api/wishlists/price-alerts: the alert joined with the product. Prices are NUMERIC (decimal strings). */
interface PriceAlert {
  product_id: string;
  target_price: number | string;
  is_triggered?: boolean;
  title: string;
  current_price: number | string;
  currency?: string | null;
  images?: unknown;
}

function Bookmarks() {
  const { t } = useTranslation();
  const TABS = [
    { key:"all",     label: t('bookmarks.all') },
    { key:"post",    label: t('bookmarks.posts'),     icon:FileText   },
    { key:"product", label: t('bookmarks.products'),  icon:ShoppingBag },
    { key:"showroom",label: t('bookmarks.showrooms'), icon:BrandLogo       },
    { key:"alerts",  label: t('bookmarks.alerts'),    icon:Bell        },
  ];

  const savedIds = useAppStore(s => s.savedIds);
  const hydrate  = useAppStore(s => s.hydrate);
  const hasHydrated = useAppStore(s => s.hasHydrated);
  const storeError = useAppStore(s => s.error);
  const isHydrating = useAppStore(s => s.isHydrating);
  const { user, authChecked } = useAuth();

  const [tab, setTab] = useState("all");
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);

  // Load bookmarks once. Keying this on savedIds re-ran it after every empty
  // result (a new `{}` each time) and requested /api/saves in a loop (F-040).
  // A failed load leaves hasHydrated false, so the next visit retries; the
  // error state's Retry button calls hydrate() directly.
  useEffect(() => {
    if (!hasHydrated) hydrate();
  }, [hasHydrated, hydrate]);

  useEffect(() => {
    if (tab === "alerts") loadAlerts();
  }, [tab]);

  const loadAlerts = async () => {
    setAlertsLoading(true);
    try {
      const { data } = await client.get("/api/wishlists/price-alerts");
      setAlerts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(apiErrorMessage(err, "Failed to load price alerts"));
    }
    setAlertsLoading(false);
  };

  const handleRemoveAlert = async (productId: string) => {
    try {
      await client.delete(`/api/wishlists/price-alerts/${productId}`);
      setAlerts(prev => prev.filter(a => a.product_id !== productId));
      toast.success(t('bookmarks.removeAlert'));
    } catch { toast.error(t('bookmarks.removeAlertFailed')); }
  };

  // Pure in-memory filtering from the store
  const filtered = Object.values(savedIds).filter(
    item => tab === 'all' || item.target_type === tab
  );

  return (
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <Bookmark className="w-6 h-6 text-primary"/>
          <h1 data-page-guide="bookmarks-header" className="font-display text-2xl font-bold">{t('bookmarks.title')}</h1>
        </div>

        <div data-page-guide="bookmarks-tabs" className="flex gap-1 overflow-x-auto pb-2 mb-4">
          {TABS.map(t=>(
            <button key={t.key} onClick={()=>setTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${tab===t.key?"bg-primary text-white":"bg-card border border-border/50 text-muted-foreground hover:bg-secondary"}`}>
              {t.icon && <t.icon className="w-3.5 h-3.5"/>}{t.label}
            </button>
          ))}
        </div>

        {/* Price Alerts tab */}
        {tab === "alerts" && (
          alertsLoading ? (
            <div className="flex justify-center py-12"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin"/></div>
          ) : alerts.length === 0 ? (
            <div className="text-center py-16">
              <Bell className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3"/>
              <p className="font-semibold">{t('bookmarks.noPriceAlerts')}</p>
              <p className="text-sm text-muted-foreground mt-1">{t('bookmarks.noPriceAlertsSubtitle')}</p>
            </div>
          ) : (
            <div data-page-guide="bookmarks-list" className="space-y-3">
              {alerts.map(a => {
                const image = firstImage(a.images);
                const dropped = a.is_triggered;
                const current = Number(a.current_price);
                const target = Number(a.target_price);
                const pct = current > 0 ? Math.round(((current - target) / current) * 100) : 0;
                return (
                  <div key={a.product_id} className={`bg-card rounded-2xl border p-4 flex items-center gap-3 ${dropped ? "border-success/30" : "border-border/50"}`}>
                    {/* Thumbnail */}
                    <div className="w-14 h-14 rounded-xl bg-secondary/30 shrink-0 overflow-hidden relative">
                      {image
                        ? <NextImage src={image} alt={a.title} fill className="object-cover" unoptimized />
                        : <div className="w-full h-full flex items-center justify-center"><ShoppingBag className="w-6 h-6 text-muted-foreground/20"/></div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/products/${a.product_id}`} className="text-sm font-semibold hover:underline line-clamp-1">{a.title}</Link>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Current: <span className="font-medium text-foreground">{formatAmount(a.current_price)} {a.currency}</span>
                        {" · "}Target: <span className="font-medium text-primary">{formatAmount(a.target_price)}</span>
                      </p>
                      {dropped ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-success bg-success-subtle px-2 py-0.5 rounded-full mt-1">
                          {t('bookmarks.priceDropped')}
                        </span>
                      ) : pct > 0 ? (
                        <span className="text-[10px] text-muted-foreground mt-0.5 block">{t('bookmarks.priceAboveTarget', { pct })}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary bg-primary-subtle px-2 py-0.5 rounded-full mt-1">
                          {t('bookmarks.priceAtTarget')}
                        </span>
                      )}
                    </div>
                    <button onClick={() => handleRemoveAlert(a.product_id)}
                      aria-label={t('bookmarks.removeAlertFor', { title: a.title || t('bookmarks.untitled') })}
                      className="shrink-0 p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded-lg hover:bg-destructive/10">
                      <Trash2 className="w-4 h-4" aria-hidden="true"/>
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* Bookmarks tabs */}
        {tab !== "alerts" && (
          isHydrating ? (
            <div className="flex justify-center py-12"><div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin"/></div>
          ) : (storeError || (!user && authChecked)) && filtered.length === 0 ? (
            <ErrorState
              message={!user ? 'Sign in to see your bookmarks' : (storeError || 'Could not load your bookmarks')}
              onRetry={!user ? () => { window.location.href = '/login?return=/bookmarks'; } : () => hydrate()}
            />
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Bookmark className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3"/>
              <p className="text-muted-foreground">{t('bookmarks.noBookmarks')}</p>
            </div>
          ) : (
            <div data-page-guide="bookmarks-list" className="space-y-3">
              {filtered.map(savedItem => {
                const { target_id, target_type, title, thumbnailUrl } = savedItem;
                return (
                  <div key={target_id} className="bg-card rounded-2xl border border-border/50 p-4 flex items-start gap-3">
                    {thumbnailUrl && (
                      <div className="w-12 h-12 rounded-xl bg-secondary/30 shrink-0 overflow-hidden relative">
                        <NextImage src={thumbnailUrl} alt={title || target_type} fill className="object-cover" unoptimized />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      {target_type === "post" && (
                        <p className="text-sm line-clamp-2">{title || t('bookmarks.untitled')}</p>
                      )}
                      {target_type === "product" && (
                        <Link href={`/products/${target_id}`} className="hover:underline">
                          <p className="text-sm font-medium">{title || t('bookmarks.untitled')}</p>
                        </Link>
                      )}
                      {target_type === "showroom" && (
                        <Link href={`/businesses`} className="hover:underline">
                          <p className="text-sm font-medium">{title || t('bookmarks.untitled')}</p>
                        </Link>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1 capitalize">{target_type}</p>
                    </div>
                    <BookmarkButton
                      targetId={target_id}
                      targetType={target_type}
                      itemData={{ title, thumbnailUrl }}
                      className="shrink-0"
                    />
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
  );
}




export default function BookmarksPage() {
  return <ErrorBoundary><Bookmarks /></ErrorBoundary>;
}
