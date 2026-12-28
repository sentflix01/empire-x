'use client'
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect } from "react";
import { entities, type UserProfile } from "@/lib/api/entities";
import type { AuthUser } from "@/lib/AuthContext";
import type { ProfileBusinessRecord } from "@/components/profile/BusinessProfile";

import { Briefcase, GraduationCap, Plus, Store, ShoppingBag, Users, Pencil } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { useProfileView } from '@/lib/ProfileViewContext';
import { Button } from "@/components/ui/button";
import PostCard from "@/components/feed/PostCard";
import NoPosts from '@/components/profile/NoPosts';
import type { Relationship } from '@/lib/socialApi';
import ProfilePartnerships from '@/components/profile/ProfilePartnerships';
import { businessTypeLabel } from '@/lib/businessTypeLabel';

type ProfilePost = React.ComponentProps<typeof PostCard>['post'];

interface PersonalProfileProps {
  profile: UserProfile;
  user: AuthUser | null;
  isOwner: boolean;
  businesses: ProfileBusinessRecord[];
  /** How the viewer relates to this person; null for the owner or until it loads. */
  relation?: Relationship | null;
}

export default function PersonalProfile({ profile, user, isOwner, businesses, relation = null }: PersonalProfileProps) {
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
      {/* Quick Actions for Owner */}
      {isOwner && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link href="/business/create" className="bg-card rounded-xl border border-border/50 p-3 text-center hover:shadow-sm transition-shadow">
            <Store className="w-5 h-5 mx-auto text-primary mb-1" />
            <p className="text-[10px] font-medium">{t('profile.addBusinessTile')}</p>
          </Link>
          <Link href="/products/create" className="bg-card rounded-xl border border-border/50 p-3 text-center hover:shadow-sm transition-shadow">
            <ShoppingBag className="w-5 h-5 mx-auto text-primary mb-1" />
            <p className="text-[10px] font-medium">{t('profile.sellProduct')}</p>
          </Link>
          <Link href="/showroom/create" className="bg-card rounded-xl border border-border/50 p-3 text-center hover:shadow-sm transition-shadow">
            <BrandLogo className="w-5 h-5 mx-auto text-primary mb-1" />
            <p className="text-[10px] font-medium">{t('profile.showroom')}</p>
          </Link>
          <Link href="/profile/edit" className="bg-card rounded-xl border border-border/50 p-3 text-center hover:shadow-sm transition-shadow">
            <Users className="w-5 h-5 mx-auto text-primary mb-1" />
            <p className="text-[10px] font-medium">{t('profile.network')}</p>
          </Link>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-card rounded-xl border border-border/50 p-1">
        {["posts", "about", "activity"].map(name => (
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
          {/* Multiple Businesses List */}
          {isOwner && businesses && businesses.length > 0 && (
            <div className="bg-card rounded-2xl border border-border/50 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-sm flex items-center gap-2"><Store className="w-4 h-4" /> {t('profile.myBusinesses')}</h3>
                <Link href="/business/create" className="text-xs text-primary hover:underline flex items-center gap-1"><Plus className="w-3 h-3" /> {t('profile.add')}</Link>
              </div>
              <div className="space-y-2">
                {businesses.map(b => (
                  <Link key={b.id} href={`/business/edit?id=${b.id}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-secondary/50 transition-colors">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0" style={{ backgroundColor: b.business_theme_color || "#2563EB" }}>
                      {b.business_name?.charAt(0) || "B"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{b.business_name}</p>
                      <p className="text-xs text-muted-foreground">{businessTypeLabel(b)}</p>
                    </div>
                    <Pencil className="w-3 h-3 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          )}
          {isOwner && (!businesses || businesses.length === 0) && (
            <div className="bg-primary-subtle rounded-2xl border border-primary/30 p-5 text-center">
              <Store className="w-8 h-8 text-primary mx-auto mb-2" />
              <h3 className="font-semibold text-sm">{t('profile.haveBusiness')}</h3>
              <p className="text-xs text-muted-foreground mt-1 mb-3">{t('profile.haveBusinessBody')}</p>
              <Link href="/business/create"><Button size="sm" className="rounded-full bg-primary hover:bg-primary-hover"><Plus className="w-3 h-3 mr-1" /> {t('profile.createBusinessProfile')}</Button></Link>
            </div>
          )}
        </div>
      )}

      {tab === "activity" && (
        <div className="bg-card rounded-2xl border border-border/50 p-8 text-center">
          <p className="text-sm text-muted-foreground">{t('profile.activitySoon')}</p>
        </div>
      )}
    </div>
  );
}
