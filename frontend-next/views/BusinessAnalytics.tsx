'use client';
import { CHART_SERIES, HEX } from '@/lib/colorTokens';
import React, { useState, useEffect } from "react";
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { entities, fetchSalesSummary, type Business, type SalesSummary, type UserProfile } from "@/lib/api/entities";
import { formatAmount } from "@/lib/money";
import { useAuth } from "@/lib/AuthContext";

import {
  ArrowLeft, TrendingUp, ShoppingBag, Eye, BarChart3, Bookmark,
  Store, Plus, Pencil, Activity, DollarSign, Package, Download, FileSpreadsheet, Lock
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, AreaChart, Area, PieChart, Pie, Cell, Legend
} from "recharts";
import { fromNow } from "@/lib/date";
import { format as dfFormat } from "date-fns";
import { useTranslation } from 'react-i18next';
import '@/lib/english/billing';
import LoadingState from '@/components/ui/LoadingState';
import '@/lib/english/business';
import '@/lib/english/analytics';
import BusinessSwitcher from "@/components/analytics/BusinessSwitcher";
import StatCard from "@/components/analytics/StatCard";
import PlanNote from "@/components/subscription/PlanNote";
import { downloadCSV, buildAnalyticsReport, revenueText } from "@/lib/exportReport";
import { toast } from "@/components/ui/use-toast";
import ErrorBoundary from '@/components/ErrorBoundary';
import ErrorState from '@/components/ui/ErrorState';
import { businessTypeLabel } from '@/lib/businessTypeLabel';

const CHART_COLORS = CHART_SERIES;

function BusinessAnalytics() {
  const { t } = useTranslation();
  /** "paid" in the page's language; a status without its own word is shown as it is. */
  const statusName = (status?: string | null) => (status ? t(`common.${status}`, { defaultValue: status.replace(/_/g, ' ') }) : '');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectedBizId = searchParams.get("business");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    // Ignores an answer that arrives after another business was chosen.
    let current = true;
    setSummary(null);
    setFailed(false);
    Promise.all([
      fetchSalesSummary(selectedBizId),
      entities.Business.filter({ owner_id: userId }, "-created_at", 50),
      entities.UserProfile.filter({ user_id: userId }).catch(() => []), // only the page colour
    ]).then(([figures, bizList, profiles]) => {
      if (!current) return;
      setSummary(figures);
      setBusinesses(bizList);
      setProfile(profiles[0] ?? null);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [userId, selectedBizId, attempt]);

  const handleSelectBusiness = (id: string | null) => {
    // The page is /analytics (app/(app)/analytics); /business/analytics does not exist.
    if (id) router.push(`/analytics?business=${encodeURIComponent(id)}`);
    else router.push('/analytics');
  };

  // Never zeros in place of figures that did not load.
  if (failed) return (
    <div className="max-w-2xl mx-auto pb-8">
      {selectedBizId && businesses.length > 0 && (
        <div className="mb-6">
          <BusinessSwitcher businesses={businesses} selectedId={selectedBizId} onSelect={handleSelectBusiness} />
        </div>
      )}
      <ErrorState message={t('analytics.loadFailed')} retryLabel={t('common.retry')} onRetry={() => setAttempt((n) => n + 1)} />
    </div>
  );

  if (!summary) return <LoadingState />;

  const selectedBusiness = businesses.find(b => b.id === selectedBizId);
  const themeColor = selectedBusiness?.business_theme_color || profile?.business_theme_color || HEX.primary;
  const bizName = selectedBusiness?.business_name || t('analytics.allBusinesses');

  // Counted by the server over all orders (routes/orders.ts, sales-summary).
  const { full, report: canDownload, products, recent_orders: recentOrders, total_orders: totalOrders, product_views: totalViews, product_saves: totalSaves } = summary;
  const totalEngagement = totalViews + totalSaves + totalOrders;
  // Paid orders of products per product view; rooms, tours and menus have no product views.
  const conversionRate = totalViews > 0 ? ((summary.paid_product_orders / totalViews) * 100).toFixed(1) : 0;
  // A chart axis can hold one currency: the one with the most revenue.
  const chartCurrency = summary.revenue[0]?.currency ?? 'ETB';

  const week = summary.last_7_days.map(d => ({ ...d, day: dfFormat(new Date(`${d.date}T12:00:00`), 'EEE') }));
  const salesData = week.map(d => ({ day: d.day, orders: d.orders, revenue: d.revenue, sales: d.revenue.find(r => r.currency === chartCurrency)?.amount ?? 0 }));
  const engagementData = week.map(d => ({ day: d.day, engagement: d.saves + d.orders, saves: d.saves, orders: d.orders }));

  // The server lists the most viewed products first.
  const productViewsData = products.slice(0, 6).map(p => ({
    name: p.title && p.title.length > 12 ? p.title.substring(0, 12) + "…" : p.title,
    views: p.view_count,
    saves: p.saves,
  }));

  // Sales by status (pie): every status, so the parts add up to the total.
  const statusBreakdown = summary.by_status.map(s => ({ name: statusName(s.status), value: s.count }));

  const stats = [
    { label: t('business.revenue'), value: revenueText(summary.revenue), icon: DollarSign, color: "text-success bg-success-subtle", note: t('analytics.paidOnly') },
    { label: t('nav.orders'), value: totalOrders, icon: ShoppingBag, color: "text-primary bg-primary-subtle" },
    { label: t('business.productViews'), value: totalViews, icon: Eye, color: "text-primary bg-primary-subtle" },
    { label: t('business.engagement'), value: totalEngagement, icon: Activity, color: "text-brand-secondary bg-brand-secondary-subtle" },
  ];

  return (
    <div className="max-w-2xl mx-auto pb-8">
      <Link href="/profile" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> {t('analytics.back')}
      </Link>

        {/* Wraps on phones: the title keeps its width and the two buttons go below it. */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold">{t('analytics.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('analytics.subtitle')}</p>
            <p className="text-xs text-muted-foreground">{t('analytics.updated', { time: dfFormat(new Date(summary.generated_at), 'HH:mm') })}</p>
          </div>
          {canDownload && <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                const report = buildAnalyticsReport({
                  bizName, revenue: summary.revenue, stats: { totalOrders, totalViews, totalSaves, totalEngagement },
                  salesData, engagementData, products, orders: recentOrders, conversionRate
                });
                downloadCSV(`${bizName.replace(/\s+/g, "_")}_analytics_${dfFormat(new Date(), "yyyyMMdd")}.csv`, report);
              }}
            >
              <Download className="w-4 h-4 mr-1" /> {t('analytics.exportCsv')}
            </Button>
            <Button
              size="sm"
              className="rounded-full bg-success hover:bg-success/90"
              onClick={() => {
                toast({
                  title: t('analytics.sheetsTitle'),
                  description: t('analytics.sheetsBody'),
                });
              }}
            >
              <FileSpreadsheet className="w-4 h-4 mr-1" /> {t('analytics.sheets')}
            </Button>
          </div>}
        </div>

        {/* Business Switcher */}
        <div className="mb-6">
          <BusinessSwitcher
            businesses={businesses}
            selectedId={selectedBizId}
            onSelect={handleSelectBusiness}
          />
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {stats.map((stat, i) => (
            <StatCard key={i} {...stat} />
          ))}
        </div>

        {full && !canDownload && <div className="mb-6"><PlanNote text={t('billing.toolNeeds.report')} tier="pro" businessId={selectedBizId || null} testId="report-plan-note" /></div>}
        {!full && (
          <div data-testid="analytics-locked" className="mb-6 rounded-2xl border border-primary/50 bg-primary/10 p-5">
            <p className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {t('billing.analyticsLockedTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('billing.analyticsLockedText')}</p>
            <Button asChild size="sm" className="mt-3 rounded-full">
              <Link href={`/business/subscription?requiredTier=premium${selectedBizId ? `&businessId=${encodeURIComponent(selectedBizId)}` : ''}`}>{t('billing.seePlans')}</Link>
            </Button>
          </div>
        )}

        {full && <>
        {/* Secondary stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-card rounded-2xl border border-border/50 p-3 text-center">
            <Bookmark className="w-4 h-4 text-primary mx-auto mb-1" />
            <p className="text-lg font-bold">{totalSaves}</p>
            <p className="text-xs text-muted-foreground">{t('analytics.productSaves')}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border/50 p-3 text-center">
            <Package className="w-4 h-4 text-primary mx-auto mb-1" />
            <p className="text-lg font-bold">{summary.product_count}</p>
            <p className="text-xs text-muted-foreground">{t('business.products')}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border/50 p-3 text-center">
            <TrendingUp className="w-4 h-4 text-success mx-auto mb-1" />
            <p className="text-lg font-bold">{conversionRate}%</p>
            <p className="text-xs text-muted-foreground">{t('analytics.conversion')}</p>
          </div>
        </div>

        {/* Sales Chart */}
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
          <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4" /> {t('analytics.sales7')}{summary.revenue.length > 1 ? ` (${chartCurrency})` : ''}
          </h3>
          {totalOrders === 0 ? (
            <div className="text-center py-8">
              <TrendingUp className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{t('analytics.noSales')}</p>
              <p className="text-xs text-muted-foreground mt-1">{t('analytics.noSalesHint')}</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" stroke={HEX.border} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  contentStyle={{ borderRadius: "12px", border: `1px solid ${HEX.border}`, fontSize: "12px" }}
                  formatter={(value, name) => name === "sales" ? [`${formatAmount(Number(value))} ${chartCurrency}`, t('business.revenue')] : [value, t('nav.orders')]}
                  cursor={{ fill: themeColor + "10" }}
                />
                <Bar dataKey="sales" fill={themeColor} radius={[6, 6, 0, 0]} name="sales" />
                <Bar dataKey="orders" fill={themeColor + "60"} radius={[6, 6, 0, 0]} name="orders" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Engagement Trend */}
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
          <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4" /> {t('analytics.trend')}
          </h3>
          {totalEngagement === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('analytics.noEngagement')}</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={engagementData}>
                <defs>
                  <linearGradient id="engGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={themeColor} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={themeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={HEX.border} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={{ borderRadius: "12px", border: `1px solid ${HEX.border}`, fontSize: "12px" }} />
                <Area type="monotone" dataKey="engagement" stroke={themeColor} strokeWidth={2} fill="url(#engGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Product Views Chart */}
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
          <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
            <Eye className="w-4 h-4" /> {t('analytics.viewCounts')}
          </h3>
          {products.length === 0 ? (
            <div className="text-center py-8">
              <Eye className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{t('analytics.noProducts')}</p>
              <Link href="/products/create" className="text-xs text-primary hover:underline mt-2 inline-block">{t('analytics.addFirst')}</Link>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={productViewsData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={HEX.border} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={70} />
                <Tooltip
                  contentStyle={{ borderRadius: "12px", border: `1px solid ${HEX.border}`, fontSize: "12px" }}
                  formatter={(value, name) => name === "views" ? [value, t('analytics.views')] : [value, t('analytics.saves')]}
                  cursor={{ fill: themeColor + "10" }}
                />
                <Bar dataKey="views" fill={themeColor} radius={[0, 6, 6, 0]} name="views" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Order Status Breakdown */}
        {totalOrders > 0 && (
          <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
            <h3 className="font-semibold text-sm mb-4">{t('analytics.statusTitle')}</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                  {statusBreakdown.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: "12px", border: `1px solid ${HEX.border}`, fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Product Performance List */}
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
          <h3 className="font-semibold text-sm mb-4">{t('analytics.performance')}</h3>
          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('analytics.noProducts')}</p>
          ) : (
            <div className="space-y-2">
              {products.slice(0, 8).map(p => {
                return (
                  <div key={p.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{p.title}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {p.view_count || 0}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Bookmark className="w-3 h-3" aria-label={t('analytics.saves')} /> {p.saves}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3" /> {p.orders}
                        </span>
                        <Badge variant="outline" className="text-xs">{statusName(p.status)}</Badge>
                      </div>
                    </div>
                    <div className="text-right ml-2 shrink-0">
                      <p className="text-sm font-bold text-primary">{formatAmount(p.price) || '0'} {p.currency}</p>
                      <p className="text-xs text-muted-foreground">{t('analytics.stock', { n: p.stock || 0 })}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        </>}

        {/* Recent Orders */}
        {totalOrders > 0 && (
          <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
            <h3 className="font-semibold text-sm mb-4">{t('analytics.recent')}</h3>
            <div className="space-y-2">
              {recentOrders.slice(0, 5).map(o => (
                <div key={o.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{o.product_title}</p>
                    <p className="text-xs text-muted-foreground">{o.buyer_name} • {fromNow(o.created_at)}</p>
                  </div>
                  <div className="text-right ml-2 shrink-0">
                    <p className="text-sm font-bold text-primary">{formatAmount(o.total_price) || '0'} {o.currency}</p>
                    <Badge variant="outline" className="text-xs">{statusName(o.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Business Management */}
        <div className="bg-card rounded-2xl border border-border/50 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Store className="w-4 h-4" /> {t('analytics.manage')}
            </h3>
            {/* One link styled as a button, not a button inside a link (re-audit F-060). */}
            <Button asChild size="sm" className="rounded-full h-7 text-xs bg-primary">
              <Link href="/business/create"><Plus className="w-3 h-3 mr-1" aria-hidden="true" /> {t('analytics.add')}</Link>
            </Button>
          </div>
          {businesses.length === 0 ? (
            <div className="text-center py-8">
              <Store className="w-10 h-10 text-muted-foreground/20 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground mb-3">{t('analytics.none')}</p>
              <Button asChild size="sm" className="rounded-full bg-primary">
                <Link href="/business/create"><Plus className="w-3 h-3 mr-1" aria-hidden="true" /> {t('analytics.createFirst')}</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {businesses.map(b => {
                const figures = summary.by_business.find(x => x.business_id === b.id);
                return (
                  <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl border border-border/40 hover:border-primary/30 transition-colors">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: b.business_theme_color || "#2563EB" }}>
                      {b.business_name?.charAt(0) || "B"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{b.business_name}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-muted-foreground">{businessTypeLabel(b)}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Package className="w-3 h-3" /> {figures?.products ?? 0}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {figures?.views ?? 0}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleSelectBusiness(b.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${b.id === selectedBizId ? "bg-primary-subtle text-primary" : "bg-secondary text-muted-foreground hover:bg-secondary/70"}`}
                      >
                        {b.id === selectedBizId ? t('common.view') : t('common.view')}
                      </button>
                      <Button asChild size="icon" variant="ghost" className="h-8 w-8">
                        <Link href={`/business/edit?id=${b.id}`} aria-label={t('analytics.edit', { name: b.business_name || t('analytics.aBusiness') })}>
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
    </div>
  );
}

export default function BusinessAnalyticsPage() {
  return <ErrorBoundary><BusinessAnalytics /></ErrorBoundary>;
}
