'use client';
import React from 'react';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import UserIdentity from '@/components/ui/UserIdentity';
import FollowButton from '@/components/friends/FollowButton';
import type { FollowState } from '@/lib/socialApi';

export interface UserCardProps {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  businessName?: string | null;
  isVerified?: boolean;
  mutualCount?: number;
  isFollowing: boolean;
  isSeed?: boolean;
  isRequested?: boolean;
  onFollowChange: (userId: string, state: FollowState) => void;
}

/**
 * UserCard — renders a single user with the Follow button.
 *
 * - Displays avatar (fallback to initials) + display name + DemoBadge (when isSeed)
 * - Shows the user's business name and mutual connection count when available
 * - The button sends the change and shows what the server answered (FollowButton)
 * - No dismiss button (unlike SuggestionCard)
 */
export function UserCard({
  userId,
  displayName,
  avatarUrl,
  businessName,
  isVerified,
  mutualCount,
  isFollowing,
  isSeed,
  isRequested,
  onFollowChange,
}: UserCardProps) {
  const { t } = useTranslation();
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-3 flex items-start gap-3">
      {/* Identity */}
      <UserIdentity
        size="sm"
        displayName={displayName}
        avatarUrl={avatarUrl}
        businessName={businessName}
        isVerified={isVerified}
        isDemo={isSeed}
        className="flex-1 min-w-0"
      />

      {/* Right column — mutual connections + follow button */}
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        {/* Mutual connections */}
        {mutualCount != null && mutualCount > 0 && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Users className="w-3 h-3 shrink-0" />
            {t('friendsPage.mutualCount', { count: mutualCount })}
          </p>
        )}

        <FollowButton userId={userId} name={displayName} following={isFollowing} requested={isRequested}
          onChange={(state) => onFollowChange(userId, state)} />
      </div>
    </div>
  );
}
