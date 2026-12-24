'use client';
/**
 * PageSkeleton — grey shapes in the layout of the page that is coming, for
 * route-level loading.tsx files and first loads (audit NB-341).
 *
 *   feed   posts            grid   product or website cards
 *   list   orders, alerts   chats  conversation list
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';

export type PageSkeletonKind = 'feed' | 'grid' | 'list' | 'chats';

const times = (n: number, row: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => row(i));

const Lines = () => (
  <div className="flex-1 space-y-2">
    <Skeleton className="h-3.5 w-2/5" />
    <Skeleton className="h-3 w-1/4" />
  </div>
);

const BODY: Record<PageSkeletonKind, () => React.ReactNode> = {
  feed: () => times(3, (i) => (
    <div key={i} className="space-y-3 rounded-2xl border border-border/50 bg-card p-4">
      <div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><Lines /></div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-40 w-full rounded-lg" />
    </div>
  )),
  grid: () => (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {times(6, (i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-border/50 bg-card">
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="space-y-2 p-3"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/3" /></div>
        </div>
      ))}
    </div>
  ),
  list: () => times(4, (i) => (
    <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/50 bg-card p-4">
      <Skeleton className="h-14 w-14 rounded-xl" /><Lines /><Skeleton className="h-6 w-16 rounded-full" />
    </div>
  )),
  chats: () => times(6, (i) => (
    <div key={i} className="flex items-center gap-3 px-1 py-2"><Skeleton className="h-11 w-11 rounded-full" /><Lines /></div>
  )),
};

export default function PageSkeleton({ kind, bare = false }: { kind: PageSkeletonKind; /** Only the content: the page's own heading is already on screen. */ bare?: boolean }) {
  const { t } = useTranslation();
  const body = BODY[kind]();
  if (bare) return <div role="status" aria-label={t('common.loadingPage')} className="space-y-3">{body}</div>;
  return (
    <div role="status" aria-label={t('common.loadingPage')} className="mx-auto w-full max-w-2xl space-y-4 p-4">
      <Skeleton className="h-7 w-40" />
      {body}
    </div>
  );
}
