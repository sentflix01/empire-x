'use client';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, EyeOff } from 'lucide-react';
import type { UserProfile } from '@/lib/api/entities';
import type { AuthUser } from '@/lib/AuthContext';
import { fetchBusinessOverview, type BusinessOverviewItem } from '@/lib/api/businessOverview';
import { getAccentTokens } from '@/lib/ProfileViewContext';
import { BusinessFeedCard } from '@/components/feed/BusinessShowroomFeed';
import BusinessProfile, { type ProfileBusinessRecord } from '@/components/profile/BusinessProfile';
import BusinessAbout from '@/components/profile/BusinessAbout';
import PersonAbout from '@/components/profile/PersonAbout';
import ProfileTabs from '@/components/profile/ProfileTabs';
import { rewardsOf } from '@/components/business/Rewards';
import ReadinessChecklist from '@/components/profile/ReadinessChecklist';

type FeedCard = React.ComponentProps<typeof BusinessFeedCard>['biz'];
/** Who can see a business, when it is not everyone. */
type Hidden = 'owner' | 'members';

interface BusinessTabsProps {
  profile: UserProfile;
  /** The businesses in the header's list; empty for someone with only the older single-business details. */
  businesses: ProfileBusinessRecord[];
  /** The same businesses as Business feed cards (lib/feedBusiness.ts). */
  cards: Array<Record<string, any>>;
  selected: ProfileBusinessRecord | null;
  /** The address names a business: show its full page instead of the cards. */
  pageOpen: boolean;
  /** Back to the cards. */
  onShowCards: () => void;
  user: AuthUser | null;
  isOwner: boolean;
}

/**
 * The Business view of a profile (owner, 1 Jan 2027). Posts: each business as
 * its card in the Business feed, which opens the full page. About: the person
 * behind the businesses, and each business on its own.
 */
export default function BusinessTabs({ profile, businesses, cards, selected, pageOpen, onShowCards, user, isOwner }: BusinessTabsProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'posts' | 'about'>('posts');
  const [about, setAbout] = useState<'person' | 'businesses'>('person');
  const [overview, setOverview] = useState<BusinessOverviewItem[]>([]);
  // Personal details need an account (docs/decisions/platform-model-decisions.md §7).
  const showPerson = Boolean(user);
  const aboutPart = showPerson ? about : 'businesses';

  // Only the owner gets businesses that others do not see, and only the owner sees the readiness checklist.
  useEffect(() => {
    setOverview([]);
    if (!isOwner) return;
    let current = true;
    fetchBusinessOverview().then(({ businesses: own }) => { if (current) setOverview(own); })
      .catch(() => undefined); // no label or checklist rather than a wrong one
    return () => { current = false; };
  }, [isOwner]);

  const hiddenNote = (id: unknown) => {
    const item = overview.find((b) => b.id === id);
    const state: Hidden | null = !item ? null : !item.live ? 'owner' : item.visibility === 'private' ? 'members' : null;
    return state && (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {t(state === 'owner' ? 'profile.onlyYouSee' : 'profile.onlyMembersSee')}
      </p>
    );
  };

  return (
    <div className="space-y-4">
      <ProfileTabs guide="profile-business-tab" value={tab} activeClass={getAccentTokens('business').activeTabClass}
        onChange={(next) => { if (next === 'posts' && tab === 'posts' && pageOpen) onShowCards(); setTab(next); }}
        tabs={[{ key: 'posts', label: t('profile.tab.posts') }, { key: 'about', label: t('profile.tab.about') }]} />

      {tab === 'posts' && (pageOpen || !cards.length ? (
        <>
          {pageOpen && businesses.length > 1 && (
            <button type="button" onClick={onShowCards} className="min-h-6 text-sm font-medium text-primary hover:underline">{t('profile.allBusinesses')}</button>
          )}
          {hiddenNote(selected?.id)}
          <BusinessProfile profile={profile} business={selected} user={user} isOwner={isOwner} />
        </>
      ) : cards.map((card) => {
        const record = businesses.find((b) => b.id === card.business_id);
        return (
          <div key={String(card.id)} className="space-y-1.5">
            {hiddenNote(card.business_id)}
            <BusinessFeedCard biz={card as FeedCard} viewer={user} ownerName={profile.display_name} ownerAvatarUrl={profile.avatar_url as string | undefined}
              ownerIsVerified={Boolean(profile.is_verified)} ownerIsSeed={Boolean(profile.is_seed)}
              ownerTickerText={profile.ticker_text} ownerTickerType={profile.ticker_type}
              ratingAvg={record?.average_rating == null ? null : Number(record.average_rating)} ratingCount={record?.review_count ?? 0} rewards={rewardsOf(record)} />
          </div>
        );
      }))}

      {tab === 'about' && (
        <>
          {showPerson && (
            <div role="group" aria-label={t('profile.tab.about')} className="flex flex-wrap gap-2">
              {([['person', isOwner ? 'profile.aboutMe' : 'profile.aboutOwner'], ['businesses', isOwner ? 'profile.myBusinesses' : 'profile.businessesHeading']] as const).map(([key, label]) => (
                <button key={key} type="button" aria-pressed={about === key} onClick={() => setAbout(key)}
                  className={`min-h-9 rounded-full border px-4 text-sm font-medium transition-colors ${about === key
                    ? 'border-brand-secondary bg-brand-secondary-subtle text-brand-secondary-subtle-foreground' : 'border-border text-muted-foreground hover:bg-secondary'}`}>
                  {t(label)}
                </button>
              ))}
            </div>
          )}
          {aboutPart === 'person' ? (
            <div className="space-y-3">
              {profile.is_verified && (
                <p className="flex items-start gap-2 rounded-2xl border border-border/50 bg-card p-5 text-sm">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {t('profile.identityChecked')}
                </p>
              )}
              {isOwner && <ReadinessChecklist businesses={overview} verified={Boolean(profile.is_verified)} />}
              <PersonAbout profile={profile} signedIn={showPerson} isOwner={isOwner} isAdmin={!isOwner && user?.role === 'admin'} />
            </div>
          ) : (
            <BusinessAbout businesses={businesses.length ? businesses : [{ ...profile, id: '' } as ProfileBusinessRecord]} ownerId={profile.user_id}
              selectedId={selected?.id ?? ''} isOwner={isOwner} isAdmin={user?.role === 'admin'} note={hiddenNote} onOpenPage={() => setTab('posts')} />
          )}
        </>
      )}
    </div>
  );
}
