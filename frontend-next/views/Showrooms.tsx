'use client'
import SafeImage from '@/components/ui/SafeImage';
import Link from 'next/link';
import React, { useState } from "react";
import { entities, type Showroom } from "@/lib/api/entities";
import { apiFetch } from "@/lib/api/client";
import { Search, Plus, Eye } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/AuthContext';
import ShowroomDoctorPanel from '@/components/showroom/ShowroomDoctorPanel';
import ErrorBoundary from '@/components/ErrorBoundary';
import ErrorState from '@/components/ui/ErrorState';
import { useLoader } from '@/lib/useLoader';
import BookmarkButton from '@/components/ui/BookmarkButton';
import { confirmAction } from '@/lib/confirmAction';
import { toast } from 'sonner';

function ShowroomSkeleton() {
  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <Skeleton className="h-28 w-full" />
      <div className="p-4 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

/** The "every category" chip; a fixed key, so the filter works in every language. */
const ALL_CATEGORIES = "all";

// Translation keys for the stored category values.
const CAT_LABELS: Record<string, string> = {
  business: "site.showrooms.cat.business", creative: "site.showrooms.cat.creative", education: "site.showrooms.cat.education", events: "site.showrooms.cat.events",
  nonprofit: "site.showrooms.cat.nonprofit", personal: "site.showrooms.cat.personal", media: "site.showrooms.cat.media", startup: "site.showrooms.cat.startup", community: "site.showrooms.cat.community",
};

function Showrooms() {
  const { t } = useTranslation();
  const { user } = useAuth();
  // A failed load shows an error with Retry, not "no websites" (audit NB-324).
  const { data, status, retry, setData } = useLoader(() => entities.Showroom.filter({ status: "published" }, "-created_at", 50), []);
  const showrooms: Showroom[] = data ?? [];
  const setShowrooms = (update: (prev: Showroom[]) => Showroom[]) => setData((prev) => update(prev ?? []));
  const loading = status === 'loading';
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);

  // BUG[2]: owner management - edit/delete published showrooms
  const mine = showrooms.filter((s) => s.owner_id && s.owner_id === user?.id);
  const [doctorOpen, setDoctorOpen] = useState<string | null>(null);
  const deleteShowroom = async (id: string) => {
    if (!(await confirmAction({ title: t('site.showrooms.confirmDelete'), confirmLabel: t('confirmDialog.delete'), destructive: true }))) return;
    try {
      const res = await apiFetch(`/api/showrooms/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) throw new Error();
      setShowrooms((prev) => prev.filter((x) => x.id !== id));
    } catch { toast.error(t('site.showrooms.deleteFailed')); }
  };
  const filtered = showrooms.filter(s => {
    const matchSearch = !search || s.title?.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === ALL_CATEGORIES || s.category === category;
    return matchSearch && matchCat;
  });

  return (
      <div data-page-guide="showrooms-header" className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-2xl font-bold">{t('site.showrooms.heading')}</h1>
            <p className="text-sm text-muted-foreground">{t('site.showrooms.explore')}</p>
          </div>
          <Link href="/showroom/create">
            <Button size="sm" className="rounded-full bg-primary hover:bg-primary-hover">
              <Plus className="w-4 h-4 mr-1" /> {t('site.showrooms.create')}
            </Button>
          </Link>
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('showrooms.title') + '...'} className="pl-9 rounded-full bg-card border-border/50" />
        </div>

        {/* Owner management (BUG[2]) */}
        {mine.length > 0 && (
          <div className="mb-4 rounded-2xl border border-border/50 bg-card p-3">
            <p className="text-xs font-semibold mb-2">{t('site.showrooms.yours')}</p>
            <div className="space-y-2">
              {mine.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3 py-2">
                  <span className="text-xs truncate flex-1">{s.title || s.id}</span>
                  <Link href={`/showroom/create?edit=${s.id}`} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-primary/15 text-primary hover:bg-primary/25">{t('site.owner.edit')}</Link>
                  <button onClick={() => deleteShowroom(s.id)} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20">{t('site.owner.delete')}</button>
                  <button onClick={() => setDoctorOpen(doctorOpen === s.id ? null : s.id)} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-success/10 text-success hover:bg-success/20">{t('site.showrooms.health')}</button>
                </div>
              ))}
              {mine.map((s) => doctorOpen === s.id ? (
                <ShowroomDoctorPanel key={'doc-' + s.id} showroomId={s.id} />
              ) : null)}
            </div>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hide">
          {[ALL_CATEGORIES, ...Array.from(new Set(showrooms.map((s) => s.category).filter((c): c is string => Boolean(c))))].map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${category === c ? "bg-primary text-white" : "bg-card border border-border/50 text-muted-foreground hover:bg-secondary"}`}>
              {c === ALL_CATEGORIES ? t('common.all') : (CAT_LABELS[c] ? t(CAT_LABELS[c]) : c)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => <ShowroomSkeleton key={i} />)}
          </div>
        ) : status === 'error' ? (
          <ErrorState message={t('site.showrooms.loadFailed')} onRetry={retry} retryLabel={t('common.retry')} />
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <BrandLogo size={48} className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold">{t('site.showrooms.none')}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t('site.showrooms.beFirst')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map(s => (
              <div key={s.id} className="relative group">
                <Link href={`/showrooms/${s.id}`} className="bg-card rounded-2xl border border-border/50 overflow-hidden hover:shadow-md transition-all block group">
                  <div className="h-28 relative overflow-hidden bg-primary-subtle">
                    {s.cover_image ? (
                      <SafeImage fill={false} width={800} height={600} loading="lazy"
                        src={s.cover_image}
                        alt={s.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={e => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BrandLogo size={32} className="w-8 h-8 text-primary group-hover:scale-110 transition-transform" />
                      </div>
                    )}
                    {/* Category badge overlay */}
                    <div className="absolute top-2 left-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/65 text-white backdrop-blur-sm">
                        {(s.category && CAT_LABELS[s.category] && t(CAT_LABELS[s.category])) || s.category || t('site.showrooms.showroom')}
                      </span>
                    </div>
                    {/* Bookmark button — positioned top-right, stops link navigation */}
                    <div className="absolute top-2 right-2">
                      <BookmarkButton
                        targetId={s.id}
                        targetType="showroom"
                        itemData={{
                          title: s.title,
                          thumbnailUrl: s.cover_image || undefined,
                        }}
                        className="p-1.5 bg-black/30 hover:bg-black/50 rounded-lg backdrop-blur-sm"
                      />
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between">
                      <h3 className="font-semibold text-sm">{s.title}</h3>
                    </div>
                    {s.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.description}</p>}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                      <Eye className="w-3 h-3" /> {s.view_count || 0} views
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}

export default function ShowroomsPage() {
  return <ErrorBoundary><Showrooms /></ErrorBoundary>;
}
