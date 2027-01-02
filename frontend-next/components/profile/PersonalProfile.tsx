'use client'
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect } from "react";
import { entities, type UserProfile } from "@/lib/api/entities";
import type { AuthUser } from "@/lib/AuthContext";

import { useProfileView } from '@/lib/ProfileViewContext';
import PostCard from "@/components/feed/PostCard";
import PersonAbout from '@/components/profile/PersonAbout';
import ProfileTabs from '@/components/profile/ProfileTabs';
import NoPosts from '@/components/profile/NoPosts';
import type { Relationship } from '@/lib/socialApi';
import ProfilePartnerships from '@/components/profile/ProfilePartnerships';

type ProfilePost = React.ComponentProps<typeof PostCard>['post'];

interface PersonalProfileProps {
  profile: UserProfile;
  user: AuthUser | null;
  isOwner: boolean;
  /** How the viewer relates to this person; null for the owner or until it loads. */
  relation?: Relationship | null;
}

export default function PersonalProfile({ profile, user, isOwner, relation = null }: PersonalProfileProps) {
  const { t } = useTranslation();
  const { profileViewTokens: accentTokens } = useProfileView();
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [tab, setTab] = useState<"posts" | "about">("posts");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    entities.Post.filter({ author_id: profile.user_id }, "-created_at", 20)
      .then(p => { setPosts(Array.isArray(p) ? p : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [profile.user_id]);

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <ProfileTabs<"posts" | "about"> guide="profile-personal-tab" value={tab} onChange={setTab} activeClass={accentTokens.activeTabClass}
        tabs={[{ key: 'posts', label: t('profile.tab.posts') }, { key: 'about', label: t('profile.tab.about') }]} />

      <ProfilePartnerships profile={profile} />

      {tab === "posts" && (
        <div className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : posts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              {isOwner ? t('profile.noPostsOwner') : <NoPosts relation={relation} />}
            </div>
          ) : (
            posts.map(p => <PostCard key={p.id} post={p} currentUserId={user?.id} onDeleted={(id) => setPosts(prev => prev.filter(x => x.id !== id))} />)
          )}
        </div>
      )}

      {tab === "about" && <PersonAbout profile={profile} signedIn={Boolean(user)} isOwner={isOwner} isAdmin={!isOwner && user?.role === "admin"} />}

    </div>
  );
}
