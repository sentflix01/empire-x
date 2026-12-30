'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Users, UserCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';
import client from '@/lib/api/client';
import { friendsApi } from '@/lib/api/friends';
import {  suggestionsApi } from '@/lib/api/suggestions';
import { useCollapse } from '@/hooks/useCollapse';
import { UserCard } from '@/components/friends/UserCard';
import FollowRequests from '@/components/friends/FollowRequests';
import { sentFollowRequests, type FollowState } from '@/lib/socialApi';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useAuth } from '@/lib/AuthContext';

// ── Skeleton card placeholder ─────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-3 flex items-start gap-3 animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-secondary shrink-0" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-3 bg-secondary rounded w-1/2" />
        <div className="h-2 bg-secondary rounded w-3/4" />
        <div className="h-6 bg-secondary rounded-full w-16 mt-2" />
      </div>
    </div>
  );
}

// ── Item shape used inside the Friends page ───────────────────────────────────
interface FriendItem {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  business_name?: string | null;
  mutual_count?: number;
  is_seed?: boolean;
}

// ── Collapsible section component ─────────────────────────────────────────────
interface FriendsSectionProps {
  title: string;
  icon: React.ComponentType<any>;
  items: FriendItem[];
  loading: boolean;
  error: string | null;
  emptyMessage: string;
  followsSet: Set<string>;
  requestedSet: Set<string>;
  onFollowChange: (userId: string, state: FollowState) => void;
  'data-page-guide'?: string;
}

function FriendsSection({
  title,
  icon: Icon,
  items,
  loading,
  error,
  emptyMessage,
  followsSet,
  requestedSet,
  onFollowChange,
  'data-page-guide': dataPageGuide,
}: FriendsSectionProps) {
  const { t } = useTranslation();
  const { visibleCount, isExpanded, showMoreButton, expand, collapse } =
    useCollapse(items.length);

  return (
    <section className="mb-6" data-page-guide={dataPageGuide}>
      {/* Section header */}
      <div className="flex items-center gap-2 mb-3 px-1">
        <Icon className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold">{title}</h2>
        {!loading && !error && items.length > 0 && (
          <span className="text-xs text-muted-foreground">({items.length})</span>
        )}
      </div>

      {/* Loading skeletons */}
      {loading && (
        <div className="space-y-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-sm text-destructive">
          {t(error)}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && items.length === 0 && (
        <p className="text-sm text-muted-foreground px-1">{emptyMessage}</p>
      )}

      {/* Cards */}
      {!loading && !error && items.length > 0 && (
        <>
          <div className="space-y-2">
            {items.slice(0, visibleCount).map((item) => (
              <UserCard
                key={item.user_id}
                userId={item.user_id}
                displayName={item.display_name}
                avatarUrl={item.avatar_url}
                businessName={item.business_name}
                mutualCount={item.mutual_count}
                isFollowing={followsSet.has(item.user_id)}
                isSeed={item.is_seed}
                isRequested={requestedSet.has(item.user_id)}
                onFollowChange={onFollowChange}
              />
            ))}
          </div>

          {/* More / Show less buttons */}
          {showMoreButton && (
            <button
              onClick={expand}
              className="mt-2 w-full text-xs font-medium text-primary hover:text-primary py-2 rounded-xl hover:bg-primary-subtle transition-colors"
            >
              {t('businessesPage.showMore', { count: items.length - 5 })}
            </button>
          )}
          {isExpanded && (
            <button
              onClick={collapse}
              className="mt-2 w-full text-xs font-medium text-muted-foreground hover:text-foreground py-2 rounded-xl hover:bg-secondary transition-colors"
            >
              {t('businessesPage.showLess')}
            </button>
          )}
        </>
      )}
    </section>
  );
}

// ── Main Friends view ─────────────────────────────────────────────────────────
function Friends() {
  const { t } = useTranslation();
  // Error states hold translation keys, so messages follow the language.
  const { user, authChecked } = useAuth();
  // Follow state — single source of truth for all sections
  const [followsSet, setFollowsSet] = useState<Set<string>>(new Set());
  const [requestedSet, setRequestedSet] = useState<Set<string>>(new Set());
  const [loadingFollows, setLoadingFollows] = useState(true);
  const [followsError, setFollowsError] = useState<string | null>(null);

  // My Friends — derived from followsSet + profile data
  const [myFriends, setMyFriends] = useState<FriendItem[]>([]);
  const [loadingMyFriends, setLoadingMyFriends] = useState(true);
  const [myFriendsError, setMyFriendsError] = useState<string | null>(null);

  // Friend Suggestions
  const [suggestions, setSuggestions] = useState<FriendItem[]>([]);
  const [loadingSugg, setLoadingSugg] = useState(true);
  const [suggError, setSuggError] = useState<string | null>(null);

  // Mutual Friends
  const [mutuals, setMutuals] = useState<FriendItem[]>([]);
  const [loadingMutual, setLoadingMutual] = useState(true);
  const [mutualError, setMutualError] = useState<string | null>(null);

  // Fire 4 parallel requests on mount
  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      if (!user) return;
      // 1. Follows list (needed to initialize button states)
      const followsPromise = client
        .get<string[]>('/api/profiles/me/follows')
        .then((r) => r.data)
        .catch(() => null);

      // 2. Suggestions
      const suggPromise = suggestionsApi.getPeople().catch(() => null);

      // 3. Mutual friends
      const mutualPromise = friendsApi.getMutual().catch(() => null);

      // 4. People I asked: their button says Requested. Without the list it says Follow, and a press still works.
      const sentPromise = sentFollowRequests().catch(() => []);

      const [followedIds, suggData, mutualData, sentIds] = await Promise.all([
        followsPromise,
        suggPromise,
        mutualPromise,
        sentPromise,
      ]);

      if (cancelled) return;

      setRequestedSet(new Set(sentIds));

      // Process follows
      if (followedIds === null) {
        setFollowsError('friendsPage.followsError');
        setFollowsSet(new Set());
        toast.error(tx('friendsPage.followsToast', 'Could not load your follows list.'));
      } else {
        setFollowsSet(new Set(followedIds));
      }
      setLoadingFollows(false);

      // Process suggestions
      if (suggData === null) {
        setSuggError('friendsPage.suggError');
      } else {
        setSuggestions(
          suggData.map((s) => ({
            user_id: s.user_id,
            display_name: s.display_name,
            avatar_url: s.avatar_url,
            business_name: s.business_name,
            mutual_count: s.mutual_count,
            is_seed: s.is_seed,
          }))
        );
      }
      setLoadingSugg(false);

      // Process mutuals
      if (mutualData === null) {
        setMutualError('friendsPage.mutualError');
      } else {
        setMutuals(
          mutualData.map((m) => ({
            user_id: m.user_id,
            display_name: m.display_name,
            avatar_url: m.avatar_url,
            business_name: (m as any).business_name,
            mutual_count: m.mutual_count,
          }))
        );
      }
      setLoadingMutual(false);

      // Build My Friends list: fetch profiles for all followed IDs
      if (followedIds !== null && followedIds.length > 0) {
        try {
          // Batch fetch profiles for followed users via the profiles list endpoint
          const profilePromises = followedIds.map((uid) =>
            client
              .get<{ user_id: string; display_name: string; avatar_url: string | null; business_name?: string | null; is_seed?: boolean }>(`/api/profiles/by-user/${uid}`)
              .then((r) => r.data)
              .catch(() => null)
          );
          const profiles = await Promise.all(profilePromises);
          if (!cancelled) {
            const validProfiles: FriendItem[] = profiles
              .filter((p): p is NonNullable<typeof p> => p !== null)
              .map((p) => ({
                user_id: p.user_id,
                display_name: p.display_name,
                avatar_url: p.avatar_url,
                business_name: p.business_name,
                is_seed: p.is_seed,
              }));
            setMyFriends(validProfiles);
          }
        } catch {
          if (!cancelled) {
            setMyFriendsError('friendsPage.myFriendsError');
          }
        }
      } else if (followedIds !== null) {
        // followedIds is empty — no friends yet, no error
      }
      setLoadingMyFriends(false);
    }

    loadAll();
    return () => { cancelled = true; };
  }, [user, authChecked]);

  // The button already saved the change; keep every section in step with it.
  const onFollowChange = useCallback((userId: string, state: FollowState) => {
    const put = (on: boolean) => (prev: Set<string>) => {
      const next = new Set(prev);
      if (on) next.add(userId); else next.delete(userId);
      return next;
    };
    setFollowsSet(put(state.following));
    setRequestedSet(put(state.requested));
    if (state.following) setSuggestions((prev) => prev.filter((s) => s.user_id !== userId));
  }, []);

  return (
    <div data-page-guide="friends-header" className="max-w-2xl mx-auto">
      <h1 data-page-guide="friends-tabs" className="font-display text-2xl font-bold mb-6">{t('friendsPage.title')}</h1>

      {user && <FollowRequests />}

      {/* My Friends */}
      <FriendsSection
        title={t('friendsPage.mine')}
        icon={UserCheck}
        items={myFriends}
        loading={loadingFollows || loadingMyFriends}
        error={myFriendsError || followsError}
        emptyMessage={t('friendsPage.mineEmpty')}
        followsSet={followsSet}
        requestedSet={requestedSet}
        onFollowChange={onFollowChange}
      />

      {/* Friend Suggestions */}
      <FriendsSection
        data-page-guide="friends-suggestions"
        title={t('friendsPage.suggestions')}
        icon={Sparkles}
        items={suggestions}
        loading={loadingSugg}
        error={suggError}
        emptyMessage={t('friendsPage.suggestionsEmpty')}
        followsSet={followsSet}
        requestedSet={requestedSet}
        onFollowChange={onFollowChange}
      />

      {/* Mutual Friends */}
      <FriendsSection
        title={t('friendsPage.mutual')}
        icon={Users}
        items={mutuals}
        loading={loadingMutual}
        error={mutualError}
        emptyMessage={t('friendsPage.mutualEmpty')}
        followsSet={followsSet}
        requestedSet={requestedSet}
        onFollowChange={onFollowChange}
      />
    </div>
  );
}

export default function FriendsPage() {
  return <ErrorBoundary><Friends /></ErrorBoundary>;
}
