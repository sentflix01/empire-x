'use client';
import React from "react";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import PageSkeleton from '@/components/ui/PageSkeleton';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import client from "@/lib/api/client";
import { useAuth } from "@/lib/AuthContext";

import { Hash, ArrowLeft } from "lucide-react";
import PostCard from "@/components/feed/PostCard";
import ErrorBoundary from '@/components/ErrorBoundary';

type FeedPost = React.ComponentProps<typeof PostCard>["post"];

function HashtagFeed() {
  const { user } = useAuth();
  const { name } = useParams();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = ['hashtag-posts', name, user?.id ?? 'guest'];
  const { data: posts = [], isPending, isError, refetch } = useQuery<FeedPost[]>({
    queryKey,
    queryFn: async () => {
      const { data } = await client.get(`/api/hashtags/${encodeURIComponent(name as string)}/posts`);
      return Array.isArray(data) ? data : [];
    },
  });

  return (
      <div data-page-guide="hashtag-header" className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Link href="/explore" className="p-2 rounded-full hover:bg-secondary transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
              <Hash className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold">#{name}</h1>
              <p className="text-xs text-muted-foreground">{posts.length} posts</p>
            </div>
          </div>
        </div>

        {isPending ? (
          <PageSkeleton kind="feed" bare />
        ) : isError && posts.length === 0 ? (
          <ErrorState message={t('home.loadFailed')} onRetry={() => { void refetch(); }} />
        ) : posts.length === 0 ? (
          <EmptyState icon={Hash} title="No posts yet"
            message={<>Be the first to use <span className="text-primary font-medium">#{name}</span></>} />
        ) : (
          <div data-page-guide="hashtag-posts" className="space-y-3">
            {posts.map(p => (
              <PostCard key={p.id} post={p} currentUserId={user?.id} onDeleted={(id) => queryClient.setQueryData<FeedPost[]>(queryKey, (prev) => prev?.filter(x => x.id !== id))} />
            ))}
          </div>
        )}
      </div>
  );
}

export default function HashtagFeedPage() {
  return <ErrorBoundary><HashtagFeed /></ErrorBoundary>;
}
