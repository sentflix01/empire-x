'use client';
import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from 'next/link';
import { RatingSummary } from '@/components/ui/Stars';
import DistanceRange from '@/components/ui/DistanceRange';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import client from "@/lib/api/client";
import { Search as SearchIcon, Users, ShoppingBag, FileText, Loader2, Mic, MicOff, MapPin, SlidersHorizontal, Calendar, DollarSign, X, Navigation, Filter, Store } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/use-debounce";
import { toast } from "sonner";
import { fromNow } from "@/lib/date";
import { useTranslation } from "react-i18next";
import ErrorBoundary from '@/components/ErrorBoundary';
import UserIdentity from '@/components/ui/UserIdentity';
import { useViewerLocation } from '@/hooks/useViewerLocation';
import { businessTypeLabel } from '@/lib/businessTypeLabel';

// ── Category tabs ────────────────────────────────────────────────────────────
// label is a translation key
const SORT_OPTIONS = [
  { value: "relevance", label: "search.sort.relevance" },
  { value: "recent",    label: "search.sort.recent" },
  { value: "distance",  label: "search.sort.distance" },
  { value: "price_asc", label: "search.sort.priceAsc" },
  { value: "price_desc", label: "search.sort.priceDesc" },
];


// ── Distance badge ────────────────────────────────────────────────────────────
function DistanceBadge({ km }: { km?: number | null }) {
  if (km == null) return null;
  const label = km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`;
  return (
    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary/80 bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded-full shrink-0">
      <Navigation className="w-2.5 h-2.5" /> {label}
    </span>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
function Search() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();

  const TABS = [
    { key: "all",       label: t('search.all'),        Icon: SearchIcon },
    { key: "users",     label: t('search.people'),     Icon: Users },
    { key: "products",  label: t('search.products'),   Icon: ShoppingBag },
    { key: "businesses", label: t('search.businesses'), Icon: Store },
    { key: "showrooms", label: t('search.showrooms'),  Icon: BrandLogo },
    { key: "posts",     label: t('search.posts'),      Icon: FileText },
  ];

  const [query, setQuery]       = useState(searchParams.get("q") || "");
  const [tab, setTab]           = useState("all");
  const [results, setResults]   = useState<Record<string, any[]>>({});
  const [loading, setLoading]   = useState(false);
  const [listening, setListening] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  // Filters
  const [sort, setSort]           = useState("relevance");
  const [radius, setRadius]       = useState("");
  const [priceMin, setPriceMin]   = useState("");
  const [priceMax, setPriceMax]   = useState("");
  const [dateFrom, setDateFrom]   = useState("");
  const [dateTo, setDateTo]       = useState("");

  // Location (shared hook: the viewer's position, or Addis Ababa when blocked)
  const { location: viewerLocation, status: locationStatus, request: askLocation } = useViewerLocation();
  const userLat = viewerLocation?.lat ?? null;
  const userLon = viewerLocation?.lon ?? null;
  const locStatus = locationStatus === 'locating' ? 'loading' : locationStatus === 'idle' ? 'idle' : 'ok';
  const locRequested = useRef(false);

  const debouncedQuery = useDebounce(query, 380);

  // Request geolocation when distance sort or radius filter is active
  const requestLocation = useCallback(() => {
    locRequested.current = true;
    void askLocation();
  }, [askLocation]);

  useEffect(() => {
    if (locationStatus === 'fallback') toast.info(t('search.defaultLocation'));
  }, [locationStatus, t]);

  // Reset all section expanded states when query changes
  useEffect(() => {
    setExpandedSections({});
  }, [debouncedQuery]);

  // Reset all section expanded states when tab changes
  useEffect(() => {
    setExpandedSections({});
  }, [tab]);
  const doSearch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { q: debouncedQuery, type: tab, sort, limit: "20" };
      if (radius)   params.radius_km = radius;
      if (priceMin) params.price_min = priceMin;
      if (priceMax) params.price_max = priceMax;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo)   params.date_to   = dateTo;
      if (userLat != null) params.lat = String(userLat);
      if (userLon != null) params.lon = String(userLon);
      const res = await client.get("/api/search", { params });
      setResults(res.data);
    } catch { setResults({}); }
    setLoading(false);
  }, [debouncedQuery, tab, sort, radius, priceMin, priceMax, dateFrom, dateTo, userLat, userLon]);

  useEffect(() => {
    const needsLoc = sort === "distance" || radius !== "";
    if (needsLoc && !locRequested.current) requestLocation();
  }, [sort, radius, requestLocation]);

  useEffect(() => {
    if (debouncedQuery.length < 2) { setResults({}); return; }
    doSearch();
  }, [debouncedQuery, tab, sort, radius, priceMin, priceMax, dateFrom, dateTo, userLat, userLon, doSearch]);

  const handleVoiceSearch = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { toast.info(t('search.voiceNotSupported')); return; }
    const r = new SR();
    r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 1;
    setListening(true);
    r.start();
    r.onresult = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => { setQuery(e.results[0][0].transcript); setListening(false); };
    r.onerror  = () => { setListening(false); toast.error(t('search.audioError')); };
    r.onend    = () => setListening(false);
  };

  const clearFilters = () => {
    setSort("relevance"); setRadius(""); setPriceMin(""); setPriceMax("");
    setDateFrom(""); setDateTo("");
  };

  const hasActiveFilters = sort !== "relevance" || radius !== "" || priceMin !== "" || priceMax !== "" || dateFrom !== "" || dateTo !== "";
  const totalResults = Object.values(results).reduce((s, a) => s + (a?.length || 0), 0);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
      <div className="max-w-2xl mx-auto">
        <h1 className="font-display text-2xl font-bold mb-4">{t('search.title')}</h1>
        <div data-page-guide="search-input" className="relative mb-3">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={query} onChange={e => setQuery(e.target.value)}
            aria-label={t('search.title')} placeholder={t('search.placeholder')} className="pl-9 pr-24 rounded-full h-11"
              // eslint-disable-next-line jsx-a11y/no-autofocus -- the search page exists for this one field; the page heading is the field label (audit NB-070)
              autoFocus />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button onClick={handleVoiceSearch}
              className={`p-1.5 rounded-full transition-colors ${listening ? "text-destructive animate-pulse" : "text-muted-foreground hover:text-foreground hover:bg-secondary"}`}
              title={t('search.voice')} aria-label={t('search.voice')}>
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setFiltersOpen(v => !v)}
              title={t('search.filters')}
              aria-label={t('search.filters')}
              aria-expanded={filtersOpen}
              className={`p-1.5 rounded-full transition-colors relative ${filtersOpen || hasActiveFilters ? "text-primary bg-primary-subtle" : "text-muted-foreground hover:text-foreground hover:bg-secondary"}`}>
              <SlidersHorizontal className="w-4 h-4" />
              {hasActiveFilters && <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-primary rounded-full" />}
            </button>
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
          </div>
        </div>

        {filtersOpen && (
          <div className="bg-card border border-border/50 rounded-2xl p-4 mb-3 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">{t('search.filters')}</span>
              </div>
              {hasActiveFilters && (
                <button onClick={clearFilters} className="text-xs text-destructive hover:underline flex items-center gap-1">
                  <X className="w-3 h-3" /> {t('search.clearAll')}
                </button>
              )}
            </div>
            <div>
              <p id="search-sort-label" className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5">{t('search.sortBy')}</p>
              <div role="group" aria-labelledby="search-sort-label" className="flex flex-wrap gap-1.5">
                {SORT_OPTIONS.map(opt => (
                  <button key={opt.value} onClick={() => { setSort(opt.value); if (opt.value === "distance" && !locRequested.current) requestLocation(); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${sort === opt.value ? "bg-primary text-white border-primary" : "border-border/50 text-muted-foreground hover:bg-secondary"}`}>
                    {t(opt.label)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {t('search.distance')}</span>
              </label>
              {locStatus === "loading" && <p className="text-xs text-muted-foreground">{t('search.detectingLocation')}</p>}
              {locStatus === "ok" && userLat && <p className="text-xs text-success mb-1.5">{t('search.locationDetected')}</p>}
              <DistanceRange id="search-distance" value={radius === "" ? null : Number(radius)} allowAnywhere defaultKm={10}
                onChange={(km) => { setRadius(km === null ? "" : String(km)); if (km !== null && !locRequested.current) requestLocation(); }} />
            </div>
            {(tab === "all" || tab === "products") && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5">
                  <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" /> {t('search.priceRange')}</span>
                </label>
                <div className="flex items-center gap-2">
                  <Input type="number" placeholder={t('search.min')} aria-label={t('search.min')} value={priceMin} onChange={e => setPriceMin(e.target.value)} className="h-8 text-xs" />
                  <span className="text-muted-foreground text-xs">—</span>
                  <Input type="number" placeholder={t('search.max')} aria-label={t('search.max')} value={priceMax} onChange={e => setPriceMax(e.target.value)} className="h-8 text-xs" />
                </div>
              </div>
            )}
            {(tab === "posts" || tab === "all") && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {t('search.datePosted')}</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <p className="text-[10px] text-muted-foreground mb-1">{t('search.from')}</p>
                    <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] text-muted-foreground mb-1">{t('search.to')}</p>
                    <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-8 text-xs" />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Category tabs ── */}
        <div data-page-guide="search-tabs" className="flex gap-1 overflow-x-auto pb-2 mb-4 no-scrollbar">
          {TABS.map(tabItem => {
            const Icon = tabItem.Icon;
            const count = tabItem.key === "all" ? totalResults : (results[tabItem.key]?.length || 0);
            return (
              <button key={tabItem.key} onClick={() => setTab(tabItem.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all shrink-0 ${tab === tabItem.key ? "bg-primary text-white" : "bg-card border border-border/50 text-muted-foreground hover:bg-secondary"}`}>
                <Icon className="w-3.5 h-3.5" />
                {tabItem.label}
                {query.length > 1 && count > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${tab === tabItem.key ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {query.length < 2 && (
          <div data-page-guide="search-empty" className="text-center py-16">
            <SearchIcon className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">{t('search.typeToSearch')}</p>
          </div>
        )}
        {query.length > 1 && !loading && totalResults === 0 && (
          <div className="text-center py-16">
            <SearchIcon className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
            <p className="font-semibold">{t('search.noResults', { query })}</p>
            <p className="text-sm text-muted-foreground mt-1">{t('search.noResultsSubtitle')}</p>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="mt-3 text-sm text-primary hover:underline">{t('search.clearFilters')}</button>
            )}
          </div>
        )}

        {/* ── Results sections ── */}

        {results.users?.length > 0 && (tab === "all" || tab === "users") && (
          <CollapsibleSection data-page-guide="search-results" title={t('search.people')} icon={Users} count={results.users.length} sectionKey="users" expandedSections={expandedSections} setExpandedSections={setExpandedSections}>
            {results.users.map(u => (
              <Link key={u.id} href={`/profile/${u.user_id}`}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/50 transition-colors">
                <UserIdentity
                  size="sm"
                  displayName={u.display_name ?? ''}
                  avatarUrl={u.avatar_url ?? null}
                  businessName={u.business_name ?? null}
                  isVerified={Boolean(u.is_verified)}
                  isDemo={Boolean(u.is_seed)}
                  className="flex-1 min-w-0"
                />
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  <DistanceBadge km={u.distance_km} />
                  {u.location && (
                    <p className="text-xs text-muted-foreground flex items-center gap-0.5">
                      <MapPin className="w-2.5 h-2.5" />{u.location}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </CollapsibleSection>
        )}

        {results.products?.length > 0 && (tab === "all" || tab === "products") && (
          <CollapsibleSection title={t('search.products')} icon={ShoppingBag} count={results.products.length} sectionKey="products" expandedSections={expandedSections} setExpandedSections={setExpandedSections} itemCount={results.products.length}>
            <div className="grid grid-cols-2 gap-3 p-3">
              {(expandedSections["products"] ? results.products : results.products.slice(0, 5)).map(p => {
                const imgs = (() => { try { return JSON.parse(p.images || "[]"); } catch { return []; } })();
                return (
                  <Link key={p.id} href={`/products/${p.id}`}
                    className="rounded-xl border border-border/40 overflow-hidden hover:shadow-sm transition-shadow group">
                    <div className="aspect-square bg-secondary/30 relative overflow-hidden">
                      {imgs[0]
                        ? <Image src={imgs[0]} alt={p.title || ''} width={200} height={200} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" unoptimized />
                        : <div className="w-full h-full flex items-center justify-center"><ShoppingBag className="w-8 h-8 text-muted-foreground/20" /></div>
                      }
                      {p.status === 'sold_out' && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <span className="text-[10px] font-bold text-white bg-black/60 px-2 py-0.5 rounded-full">{t('marketplace.outOfStock')}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-2 space-y-0.5">
                      <p className="text-xs font-medium truncate">{p.title}</p>
                      <p className="text-xs text-primary font-bold">{p.price?.toLocaleString()} {p.currency}</p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {Number(p.average_rating) > 0 && (
                          <span className="text-[10px] text-primary flex items-center gap-0.5">
                            ★ {Number(p.average_rating).toFixed(1)}
                          </span>
                        )}
                        <DistanceBadge km={p.distance_km} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CollapsibleSection>
        )}

        {results.businesses?.length > 0 && (tab === "all" || tab === "businesses") && (
          <CollapsibleSection title={t('search.businesses')} icon={Store} count={results.businesses.length} sectionKey="businesses" expandedSections={expandedSections} setExpandedSections={setExpandedSections}>
            {results.businesses.map(b => (
              <Link key={b.id} href={`/profile/${b.owner_id}?view=business`} data-testid="search-business"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/50 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-primary-subtle flex items-center justify-center shrink-0 overflow-hidden">
                  {b.business_logo_url ? <Image src={b.business_logo_url} alt="" width={40} height={40} className="w-full h-full object-cover rounded-xl" unoptimized /> : <Store className="w-5 h-5 text-primary" aria-hidden="true" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-medium truncate">{b.business_name}</p>
                    <DistanceBadge km={b.distance_km} />
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <RatingSummary average={b.average_rating} count={b.review_count} className="shrink-0" />
                    <p className="text-xs text-muted-foreground truncate">{businessTypeLabel(b)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </CollapsibleSection>
        )}

        {results.showrooms?.length > 0 && (tab === "all" || tab === "showrooms") && (
          <CollapsibleSection title={t('search.showrooms')} icon={BrandLogo} count={results.showrooms.length} sectionKey="showrooms" expandedSections={expandedSections} setExpandedSections={setExpandedSections}>
            {results.showrooms.map(s => (
              <Link key={s.id} href={`/showrooms/${s.id}`}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/50 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-primary-subtle flex items-center justify-center shrink-0 overflow-hidden">
                  {s.logo_url ? <Image src={s.logo_url} alt={s.title || ''} width={40} height={40} className="w-full h-full object-cover rounded-xl" unoptimized /> : <BrandLogo className="w-5 h-5 text-primary" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-medium truncate">{s.title}</p>
                    <DistanceBadge km={s.distance_km} />
                  </div>
                  <p className="text-xs text-muted-foreground">{s.category} · {s.view_count} {t('search.views')}</p>
                </div>
              </Link>
            ))}
          </CollapsibleSection>
        )}

        {results.posts?.length > 0 && (tab === "all" || tab === "posts") && (
          <CollapsibleSection title={t('search.posts')} icon={FileText} count={results.posts.length} sectionKey="posts" expandedSections={expandedSections} setExpandedSections={setExpandedSections}>
            {results.posts.map(p => (
              <div key={p.id} className="p-3 rounded-xl hover:bg-secondary/50 transition-colors border-b border-border/30 last:border-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                    {p.author_avatar ? <Image src={p.author_avatar} alt={p.author_name || ''} width={24} height={24} className="w-full h-full object-cover rounded-full" unoptimized /> : p.author_name?.charAt(0)}
                  </div>
                  <p className="text-xs font-medium">{p.author_name}</p>
                  <p className="text-[10px] text-muted-foreground ml-auto">{fromNow(p.created_at)}</p>
                </div>
                <p className="text-sm line-clamp-2">{p.content}</p>
                <p className="text-xs text-muted-foreground mt-1">❤️ {p.like_count} · 💬 {p.comment_count}</p>
              </div>
            ))}
          </CollapsibleSection>
        )}

      </div>
  );
}

// ── Section wrapper ──────────────────────────────────────────────────────────
function CollapsibleSection({
  title,
  icon: Icon,
  count,
  sectionKey,
  expandedSections,
  setExpandedSections,
  children,
  itemCount,
}: {
  title: string;
  icon: any;
  count: number;
  sectionKey: string;
  expandedSections: Record<string, boolean>;
  setExpandedSections: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  children: React.ReactNode;
  /** Override item count for sections where children don't map 1:1 to items (e.g. grid wrappers) */
  itemCount?: number;
}) {
  const isExpanded = !!expandedSections[sectionKey];
  const items = React.Children.toArray(children);
  // When itemCount is provided (e.g. grid sections), use it for show-more logic
  const effectiveCount = itemCount ?? items.length;
  const visibleItems = (itemCount == null && !isExpanded) ? items.slice(0, 5) : items;
  const hiddenCount = effectiveCount - 5;

  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2 px-1">
        <Icon className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-xs text-muted-foreground">({count})</span>
      </div>
      <div className="bg-card dark:bg-card rounded-2xl border border-border/50 overflow-hidden divide-y divide-border/30">
        {visibleItems}
      </div>
      {!isExpanded && hiddenCount > 0 && (
        <button
          onClick={() => setExpandedSections(prev => ({ ...prev, [sectionKey]: true }))}
          className="mt-1.5 w-full text-xs font-medium text-primary hover:text-primary py-2 rounded-xl hover:bg-primary-subtle transition-colors"
        >
          Show {hiddenCount} more
        </button>
      )}
      {isExpanded && (
        <button
          onClick={() => setExpandedSections(prev => ({ ...prev, [sectionKey]: false }))}
          className="mt-1.5 w-full text-xs font-medium text-muted-foreground hover:text-foreground py-2 rounded-xl hover:bg-secondary transition-colors"
        >
          Show less
        </button>
      )}
    </div>
  );
}

export default function SearchPage() {
  return <ErrorBoundary><Search /></ErrorBoundary>;
}
