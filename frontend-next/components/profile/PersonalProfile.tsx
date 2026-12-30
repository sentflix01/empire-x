'use client'
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect } from "react";
import { entities, type UserProfile } from "@/lib/api/entities";
import type { AuthUser } from "@/lib/AuthContext";

import { Briefcase, GraduationCap } from "lucide-react";
import { useProfileView } from '@/lib/ProfileViewContext';
import PostCard from "@/components/feed/PostCard";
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
  const [tab, setTab] = useState("posts");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    entities.Post.filter({ author_id: profile.user_id }, "-created_at", 20)
      .then(p => { setPosts(Array.isArray(p) ? p : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [profile.user_id]);

  // Stored as JSON text; anything else (null, bad JSON, not a list) shows nothing.
  const jsonList = (raw: unknown): any[] => { try { const v = JSON.parse(String(raw || "[]")); return Array.isArray(v) ? v : []; } catch { return []; } };
  const skills = jsonList(profile.skills);
  const experience = jsonList(profile.experience);
  const education = jsonList(profile.education);

  return (
    <div data-page-guide="profile-personal-tab" className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 bg-card rounded-xl border border-border/50 p-1">
        {["posts", "about"].map(name => (
          <button key={name} onClick={() => setTab(name)} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${tab === name ? accentTokens.activeTabClass : "text-muted-foreground hover:bg-secondary"}`}>
            {t(`profile.tab.${name}`)}
          </button>
        ))}
      </div>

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

      {tab === "about" && (
        <div className="space-y-3">
          {profile.bio && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-2">{t('profile.about')}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{profile.bio}</p>
            </div>
          )}
          {profile.headline && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-2">{t('profile.headline')}</h3>
              <p className="text-sm text-muted-foreground">{profile.headline}</p>
            </div>
          )}
          {profile.location && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-2">{t('profile.location')}</h3>
              <p className="text-sm text-muted-foreground">{profile.location}</p>
            </div>
          )}
          {skills.length > 0 && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-3">{t('profile.skills')}</h3>
              <div className="flex flex-wrap gap-2">
                {skills.map((s, i) => <span key={i} className="px-3 py-1 rounded-full bg-secondary text-xs font-medium">{s}</span>)}
              </div>
            </div>
          )}
          {experience.length > 0 && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Briefcase className="w-4 h-4" />{t('profile.experience')}</h3>
              <div className="space-y-3">
                {experience.map((e, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0"><Briefcase className="w-4 h-4 text-muted-foreground" /></div>
                    <div>
                      <p className="text-sm font-medium">{e.title}</p>
                      <p className="text-xs text-muted-foreground">{e.company}</p>
                      <p className="text-xs text-muted-foreground">{e.period}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {education.length > 0 && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><GraduationCap className="w-4 h-4" />{t('profile.education')}</h3>
              <div className="space-y-3">
                {education.map((e, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0"><GraduationCap className="w-4 h-4 text-muted-foreground" /></div>
                    <div>
                      <p className="text-sm font-medium">{e.degree}</p>
                      <p className="text-xs text-muted-foreground">{e.school}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
