'use client';
import { HEX, IDENTITY, token } from '@/lib/colorTokens';
import React, { useState, useEffect } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from "@/lib/AuthContext";
import { entities, type Business, type UserProfile } from "@/lib/api/entities";
import { resolveMediaUrl } from "@/lib/media";
import SafeImage from "@/components/ui/SafeImage";

import { motion, AnimatePresence } from "framer-motion";
import { Edit2, MapPin, Store, Plus, ArrowLeft, User, MessageCircle } from "lucide-react";
import { useStartChat } from "@/lib/messaging";
import FollowButton from '@/components/friends/FollowButton';
import { relationship, type Relationship } from '@/lib/socialApi';
import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import PersonalProfile from "@/components/profile/PersonalProfile";
import BusinessTabs from "@/components/profile/BusinessTabs";
import { ownerFeedCards } from '@/lib/feedBusiness';
import ClosingNotice from '@/components/business/ClosingNotice';
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import TickerBar from "@/components/feed/TickerBar";
import { DemoBadge } from "@/components/profile/DemoBadge";
import StartBusinessCard from '@/components/profile/StartBusinessCard';
import ErrorBoundary from '@/components/ErrorBoundary';
import { fillForWhiteText } from '@/lib/contrast';
import { useProfileView } from '@/lib/ProfileViewContext';
import PhotoViewer, { type ViewerPhoto } from '@/components/feed/PhotoViewer';

function Profile() {
  const { t } = useTranslation();
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const viewParam = searchParams.get("view");
  const { user, authChecked } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewerPhoto, setViewerPhoto] = useState<ViewerPhoto | null>(null);
  const { profileViewMode, setProfileViewMode } = useProfileView();
  const [businesses, setBusinesses] = useState<ProfileBusiness[]>([]);
  const hasBusinessView = businesses.length > 0 || Boolean(profile?.has_business_profile);
  // Without an account only the business is shown; personal profiles need sign-in.
  // Nor is there a business view of someone without a business: it was an empty page (owner, 1 Jan 2027).
  const view = !user ? 'business' : profileViewMode === 'business' && hasBusinessView ? 'business' : 'personal';
  // The same businesses as the cards people see in the Business feed.
  const [cards, setCards] = useState<Array<Record<string, any>>>([]);
  const [selectedBizId, setSelectedBizId] = useState<string | null>(null);
  const [linkUnavailable, setLinkUnavailable] = useState(false);
  const [tickerOn, setTickerOn] = useState(false);
  const [relation, setRelation] = useState<Relationship | null>(null);

  // Follow, Requested or Unfollow. No button if this can't load.
  const otherId = profile?.user_id && user?.id && profile.user_id !== user.id ? profile.user_id : null;
  useEffect(() => {
    let live = true;
    setRelation(null);
    if (otherId) relationship(otherId).then((r) => { if (live) setRelation(r); }).catch(() => undefined);
    return () => { live = false; };
  }, [otherId]);

  useEffect(() => {
    // Without an account a link to someone's page still loads: the API answers
    // only for owners of a public business. /profile alone needs a person.
    if (!user && (!authChecked || !id)) {
      if (authChecked) setLoading(false);
      return;
    }
    loadProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id, authChecked]);

  // Honour ?view= whenever the URL carries it (feed links say which profile:
  // personal feed → personal, business view → business). Without it, the
  // profile's own type decides (below).
  const viewParamRef = React.useRef(viewParam);
  viewParamRef.current = viewParam;
  useEffect(() => {
    if (viewParam === 'business' || viewParam === 'personal') {
      setProfileViewMode(viewParam);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewParam, id]);

  const loadProfile = async () => {
    const targetUserId = (id as string | undefined) || user?.id;
    if (!targetUserId) return;
    setLoading(true);
    try {

      // ── Parallel fetches — 2 RTTs instead of 3 ──────────────────────────
      const [profiles, bizList, showroomList] = await Promise.all([
        entities.UserProfile.filter({ user_id: targetUserId }),
        entities.Business.filter({ owner_id: targetUserId }, "-created_at", 50).catch(() => []),
        entities.Showroom.filter({ owner_id: targetUserId, status: "published" }, "-updated_at", 50).catch(() => []),
      ]);

      if (profiles.length > 0) {
        setProfile(profiles[0]);
        // Default ticker ON if not explicitly set to 'none'
        const tickerType = profiles[0].ticker_type;
        setTickerOn(tickerType !== 'none'); // on by default unless user turned it off
        // Only set view from profile_type if no ?view= param was in the URL on entry
        if (!viewParamRef.current) {
          setProfileViewMode(profiles[0].profile_type === "business" ? "business" : "personal");
        }
      }
      const showroomBusinesses = showroomList.map(showroom => {
        const sections = typeof showroom.sections === "string" ? showroom.sections : JSON.stringify(showroom.sections ?? []);
        let contact: { location?: string } = {};
        try { contact = JSON.parse(sections).find((section: { type?: string }) => section.type === "contact") ?? {}; } catch {}
        const businessFields = {
          owner_id: targetUserId,
          business_name: showroom.title || "Business",
          business_category: String(showroom.category || "other"),
          business_description: showroom.description || "",
          business_theme_color: String(showroom.theme_color || "#2563EB"),
          business_logo_url: String(showroom.logo_url || ""),
          business_cover_url: String(showroom.cover_image || ""),
          business_address: contact.location || "",
          business_sections: sections,
          showroom_id: showroom.id,
          showroom_slug: String(showroom.slug || ""),
        };
        // A site belongs to the business it is linked to; older sites without a link match by name.
        const existing = bizList.find(business => showroom.business_id && business.id === showroom.business_id)
          ?? bizList.find(business => business.business_name?.trim().toLowerCase() === String(showroom.title || "").trim().toLowerCase());
        const merged: ProfileBusiness = existing ? withSite(existing, businessFields) : { ...businessFields, id: `showroom-${showroom.id}` };
        return merged;
      });
      const mergedBusinesses: ProfileBusiness[] = [...bizList];
      const mergedIds = new Set<string>();
      // Sites arrive most recently updated first, so the newest one wins for each business.
      for (const showroom of showroomBusinesses) {
        const matchIndex = mergedBusinesses.findIndex(business => business.id === showroom.id);
        const nameIndex = matchIndex >= 0 ? matchIndex : mergedBusinesses.findIndex(business =>
          business.business_name?.trim().toLowerCase() === showroom.business_name?.trim().toLowerCase(),
        );
        if (nameIndex >= 0) {
          const target = mergedBusinesses[nameIndex];
          if (mergedIds.has(target.id)) continue;
          mergedIds.add(target.id);
          mergedBusinesses[nameIndex] = withSite(target, showroom);
        } else {
          mergedIds.add(showroom.id);
          mergedBusinesses.push(showroom);
        }
      }
      setBusinesses(mergedBusinesses);
      setCards(ownerFeedCards(bizList, showroomList));
      // The linked business at once, so its page never starts with another one's name.
      const linked = mergedBusinesses.find(b => b.id === searchParams.get('business'));
      if (mergedBusinesses.length > 0) setSelectedBizId((linked ?? mergedBusinesses[0]).id);
    } catch (err) {
      const message = err instanceof Error ? err.message : String((err as { error?: unknown })?.error ?? '');
      if (message.includes("Authentication required") || message.includes("auth")) {
        router.push("/login");
        return;
      }
    }
    setLoading(false);
  };

  // One business's full page: /profile?view=business&business=<id>. Without it the Business view shows the cards.
  const linkedId = searchParams.get('business');
  const linkedExists = businesses.some(b => b.id === linkedId);
  useEffect(() => {
    if (loading) return;
    // Hidden or gone: say so instead of quietly showing another business (audit PB-11).
    setLinkUnavailable(Boolean(linkedId) && !linkedExists);
    if (linkedExists) setSelectedBizId(linkedId);
  }, [linkedId, linkedExists, loading]);
  const showBusinessPage = (businessId: string | null) =>
    router.push(`${pathname}?view=business${businessId ? `&business=${encodeURIComponent(businessId)}` : ''}`, { scroll: false });

  const handleFlip = () => {
    if (businesses.length === 0 && !profile?.has_business_profile) return;
    const next = view === "personal" ? "business" : "personal";
    setProfileViewMode(next);
  };

  const isOwner = Boolean(user) && user?.id === profile?.user_id;
  const connections = <><strong>{profile?.connection_count || 0}</strong> <span className="text-muted-foreground">{t('profile.connections', { count: profile?.connection_count || 0 })}</span></>;
  const chat = useStartChat();
  const selectedBusiness = businesses.find(b => b.id === selectedBizId) || null;
  // The business view shows the business that is selected: its own logo,
  // cover and name. The profile's older single-business fields are only for
  // someone without a business record.
  const shownBusiness = selectedBusiness ?? profile;
  const bizLogoUrl = shownBusiness?.business_logo_url;
  const bizCoverUrl = shownBusiness?.business_cover_url;
  const bizCoverPosition = selectedBusiness?.business_cover_url ? 'center' : (profile?.business_cover_position || 'center');
  const bizName = shownBusiness?.business_name;
  // The one owner button: Edit, for the person and for the selected business.
  // Orders, products and payments are run in My business.
  const ownerAction = view !== 'business' ? { href: '/profile/edit', label: t('common.edit') }
    : !selectedBizId ? { href: '/profile/edit?tab=business', label: t('common.edit') }
    : selectedBizId.startsWith('showroom-')
      // A website with no business record behind it has no page in My business.
      ? { href: `/showroom/create?edit=${encodeURIComponent(selectedBizId.slice('showroom-'.length))}`, label: t('myBusiness.editWebsite') }
      : { href: `/business/edit?id=${encodeURIComponent(selectedBizId)}&from=profile`, label: t('common.edit') };

  if (loading) return (
    <div data-page-guide="profile-header" className="max-w-2xl mx-auto space-y-3">
      {/* Cover skeleton */}
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        <Skeleton className="h-28 w-full" />
        <div className="px-5 pb-4">
          <div className="flex items-end justify-between -mt-12 mb-4">
            <Skeleton className="w-24 h-24 rounded-2xl" />
            <div className="flex gap-2 mb-2">
              <Skeleton className="h-8 w-16 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-5 w-40 mb-2" />
          <Skeleton className="h-4 w-60 mb-2" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
    </div>
  );

  if (!profile || (!user && !businesses.length)) return (
    <div className="max-w-xl mx-auto text-center py-20">
      {!user ? (
        <>
          <div className="w-16 h-16 rounded-full bg-primary-subtle flex items-center justify-center mx-auto mb-4">
            <BrandLogo size={28} className="w-7 h-7 text-primary" />
          </div>
          <h2 data-page-guide="profile-sign-in" className="font-display text-xl font-bold">{t('profile.signInTitle')}</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-6">{t('profile.signInBody')}</p>
          <div data-page-guide="profile-sign-in-buttons" className="flex gap-3 justify-center">
            <Link href={`/login?return=${encodeURIComponent(pathname || "/")}`}><Button className="rounded-xl">{t('shell.signIn')}</Button></Link>
            <Link href={`/register?return=${encodeURIComponent(pathname || "/")}`}><Button variant="outline" className="rounded-xl">{t('shell.joinFree')}</Button></Link>
          </div>
        </>
      ) : (
        <>
          <BrandLogo size={48} className="w-12 h-12 text-primary mx-auto mb-3" />
          <h2 data-page-guide="page-notice" className="font-display text-xl font-bold">{t('profile.notFoundTitle')}</h2>
          <p className="text-sm text-muted-foreground mt-1">{t('profile.notFoundBody')}</p>
          <Link data-page-guide="page-notice-action" href="/"><Button variant="outline" className="mt-4 rounded-full">Go Home</Button></Link>
        </>
      )}
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto">
        {/* Demo account notice banner — non-dismissible, shown for seed/AI-generated profiles */}
        {profile.is_seed && (
          <div className="mb-3 flex items-center gap-2 px-4 py-3 bg-primary-subtle border border-primary/30 rounded-2xl text-primary-subtle-foreground text-sm font-medium">
            <DemoBadge />
            <span>{t('profile.demoAccount')}</span>
          </div>
        )}
        {/* Back button — shown when navigated from another page */}
        <button
          onClick={() => router.back()}
          className="tap-target flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {t('common.back')}
        </button>
        {viewerPhoto && (
          <PhotoViewer photos={[viewerPhoto]} author={view === "business" ? bizName : profile.display_name} onClose={() => setViewerPhoto(null)} />
        )}
        {view === "business" && linkUnavailable && (
          <p role="status" className="mb-3 rounded-2xl border border-border/50 bg-secondary px-4 py-3 text-sm">{t('profile.linkedBusinessUnavailable')}</p>
        )}
        {/* Profile Header Card */}
        <div data-page-guide="profile-header" className="bg-card rounded-2xl border border-border/50 overflow-hidden mb-4">
          {/* Cover — personal: primary/accent (blue→purple) · business: gold scheme */}
          <div className={`h-28 relative transition-all duration-300 ${view === "business" ? "bg-primary" : "bg-primary"}`}>
            {view === "business" && (
              <SafeImage src={bizCoverUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: bizCoverPosition }} />
            )}
            {view === "personal" && (
              <SafeImage src={profile.cover_url} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: profile.cover_position || 'center' }} />
            )}
            {(view === "business" ? bizCoverUrl : profile.cover_url) && (
              <button type="button" aria-label={t('profile.openCover')} className="absolute inset-0 cursor-zoom-in"
                onClick={() => setViewerPhoto({ src: resolveMediaUrl(view === "business" ? bizCoverUrl : profile.cover_url) ?? '', alt: t('profile.coverPhoto') })} />
            )}
          </div>
          <div className="px-5 pb-4">
            {/* Row 1: Avatar (left) + Toggle + Edit button (right) */}
            <div className="flex items-start justify-between gap-2">
              <div className="relative -mt-12 shrink-0">
                <div data-page-guide="profile-avatar" className="relative w-24 h-24 rounded-2xl bg-card p-0.5 shadow-lg">
                  {(view === "personal" ? profile.avatar_url : bizLogoUrl) && (
                    <button type="button" aria-label={view === "personal" ? t('profile.openPhoto') : t('profile.openLogo')}
                      className="absolute inset-0 z-10 cursor-zoom-in rounded-2xl"
                      onClick={() => setViewerPhoto(view === "personal"
                        ? { src: resolveMediaUrl(profile.avatar_url) ?? '', alt: profile.display_name || t('profile.profilePhoto') }
                        : { src: resolveMediaUrl(bizLogoUrl) ?? '', alt: bizName || t('profile.logo') })} />
                  )}
                  {view === "personal" ? (
                    <div className="w-full h-full rounded-xl overflow-hidden flex items-center justify-center text-white text-3xl font-bold"
                      style={{ background: token.primary }}>
                      <SafeImage src={profile.avatar_url} alt={profile.display_name || t('profile.profilePhoto')} className="w-full h-full object-cover rounded-xl"
                        fallback={profile.display_name?.charAt(0) || "U"} />
                    </div>
                  ) : bizLogoUrl ? (
                    <SafeImage src={bizLogoUrl} alt={bizName || t('profile.logo')} className="w-full h-full rounded-xl object-cover"
                      fallback={<div className="w-full h-full rounded-xl bg-primary flex items-center justify-center text-white text-3xl font-bold">{bizName?.charAt(0) || "B"}</div>} />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-primary flex items-center justify-center text-white text-3xl font-bold overflow-hidden">
                      {bizName?.charAt(0) || "B"}
                    </div>
                  )}
                </div>
              </div>

              {/* Personal / Business toggle — between avatar and edit buttons. It wraps on
                  narrow phones: at 360 px the Message button ran off the screen (14 Dec 2026).
                  Only the avatar overlaps the cover: a wrapped row used to end up behind it. */}
              <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 pt-2">
                {hasBusinessView && user && (
                  <div data-page-guide="profile-view-toggle" className="flex items-center bg-secondary/60 rounded-full p-0.5 ring-1 ring-border/40 gap-0">
                    <button
                      onClick={() => view !== 'personal' && handleFlip()}
                      aria-pressed={view === 'personal'}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all"
                      style={view === 'personal' ? { background: IDENTITY.personal.css, color: 'white' } : { color: token.muted }}
                    >
                      <User className="w-3 h-3" /> {t('profile.personalTab')}
                    </button>
                    <button
                      onClick={() => view !== 'business' && handleFlip()}
                      aria-pressed={view === 'business'}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all"
                      style={view === 'business' ? { background: IDENTITY.business.css, color: 'white' } : { color: token.muted }}
                    >
                      <Store className="w-3 h-3" /> {t('profile.businessTab')}
                    </button>
                  </div>
                )}

                {!isOwner && profile?.user_id && view !== 'business' && (
                  // A personal chat (it follows their "who can message me"; the reason shows if not).
                  <div className="flex items-center gap-2">
                    {relation && (
                      <FollowButton userId={profile.user_id} name={profile.display_name || ''} following={relation.following} requested={relation.requested}
                        onChange={(state) => {
                          const change = Number(state.following) - Number(relation.following);
                          setRelation({ ...relation, ...state });
                          if (change) setProfile((p) => p && { ...p, follower_count: Math.max(0, (p.follower_count || 0) + change) });
                        }} />
                    )}
                    <Button size="sm" className="rounded-full h-8" disabled={chat.busy}
                      onClick={() => void chat.start({ userId: profile.user_id })}>
                      <MessageCircle className="w-3 h-3 mr-1" aria-hidden="true" /> {t('profile.message')}
                    </Button>
                  </div>
                )}
                {isOwner && (
                  <div className="flex gap-2 items-center">
                    <Button asChild variant="outline" size="sm" className="rounded-full h-8">
                      <Link data-page-guide="profile-edit-btn" href={ownerAction.href}>
                        <Edit2 className="w-3 h-3 mr-1" aria-hidden="true" /> {ownerAction.label}
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Name + Info */}
            <div className="mt-3" style={{ perspective: "1000px" }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={view}
                  initial={{ opacity: 0, rotateY: -25, x: -10 }}
                  animate={{ opacity: 1, rotateY: 0, x: 0 }}
                  exit={{ opacity: 0, rotateY: 25, x: 10 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "center", backfaceVisibility: "hidden" }}
                >
                  {view === "personal" ? (
                    <>
                      <div className="flex items-center gap-2">
                        <h1 className="font-display text-xl font-bold">{profile.display_name}</h1>
                        {profile.is_verified && (
                          <span data-page-guide="profile-verified"><VerifiedBadge type={profile.verification_type} size="lg" /></span>
                        )}
                        {profile.is_seed && <DemoBadge />}
                      </div>
                      {profile.headline && <p className="text-sm text-muted-foreground">{profile.headline}</p>}
                      {profile.bio && <p className="text-sm mt-2">{profile.bio}</p>}
                      {profile.location && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-2"><MapPin className="w-3 h-3" />{profile.location}</p>
                      )}
                      <div className="flex gap-4 mt-3 text-sm">
                        {isOwner ? <Link href="/friends" className="underline-offset-2 hover:underline">{connections}</Link> : <span>{connections}</span>}
                        <span><strong>{profile.follower_count || 0}</strong> <span className="text-muted-foreground">{t('profile.followers', { count: profile.follower_count || 0 })}</span></span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="font-display text-xl font-bold">{bizName}</h1>
                        {profile.is_verified && (
                          <VerifiedBadge type={profile.verification_type} size="lg" ofOwner />
                        )}
                        <Badge variant="outline" className="text-primary border-primary/30 text-[10px]">{businessTypeLabel(shownBusiness, t)}</Badge>
                      </div>
                      {shownBusiness?.business_description && (
                        <p className="text-sm text-muted-foreground mt-1">{shownBusiness.business_description}</p>
                      )}
                      {shownBusiness?.business_address && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-2"><MapPin className="w-3 h-3" />{shownBusiness.business_address}</p>
                      )}
                      {/* Business List - beside the business name */}
                      {businesses.length > 0 && (
                        <div className="mt-3">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{t('profile.businessesHeading')}</span>
                          </div>
                          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                            {businesses.map(b => (
                              <button
                                key={b.id}
                                aria-pressed={b.id === selectedBizId}
                                onClick={() => { setSelectedBizId(b.id); setLinkUnavailable(false); if (linkedExists) showBusinessPage(b.id); }}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                                  b.id === selectedBizId
                                    ? "text-white shadow-sm"
                                    : "bg-secondary/50 text-muted-foreground hover:bg-secondary"
                                }`}
                                style={b.id === selectedBizId ? { backgroundColor: fillForWhiteText(b.business_theme_color || HEX.primary) } : {}}
                              >
                                <span>{b.business_name?.charAt(0) || "B"}</span>
                                <span>{b.business_name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {isOwner && businesses.length === 0 && (
                        <Link data-page-guide="profile-create-showroom" href="/business/create" className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-3">
                          <Plus className="w-3 h-3" /> Create a business
                        </Link>
                      )}
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Ticker preview strip — visible when ticker is on (owner sees live preview; visitors see the ticker) */}
        {tickerOn && profile.ticker_text && profile.ticker_type && profile.ticker_type !== 'none' && (
          <div className="mb-4 rounded-2xl overflow-hidden border border-border/50 shadow-sm">
            <TickerBar text={profile.ticker_text} type={profile.ticker_type} />
          </div>
        )}
        {isOwner && user?.has_business === false && profileViewMode === 'business' && !hasBusinessView && <div className="mb-4"><StartBusinessCard /></div>}
        {/* Profile Content */}
        <div style={{ perspective: "1200px" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, rotateY: -18, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: 18, scale: 0.96 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "center", backfaceVisibility: "hidden" }}
            >
              {view === "personal" ? (
                <PersonalProfile profile={profile} user={user} isOwner={isOwner} relation={relation} />
              ) : (
                <>
                  {selectedBusiness?.id && !String(selectedBusiness.id).startsWith('showroom-') && (
                    <ClosingNotice businessId={selectedBusiness.id} className="mb-4" />
                  )}
                  <BusinessTabs profile={profile} businesses={businesses} cards={cards} selected={selectedBusiness} pageOpen={linkedExists}
                    onShowCards={() => showBusinessPage(null)} user={user} isOwner={isOwner} />
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
  );
}

/** A business on the profile: a business record, or one built from a published site. */
type ProfileBusiness = Business & { showroom_id?: string; showroom_slug?: string };

/**
 * A business with its published website: the business's own name, description,
 * pictures and contact win; the website fills what the business left empty and
 * brings its sections (DECISIONS 2026-12-29). Before, the website's copy won,
 * so a renamed business kept its old name here.
 */
function withSite(business: ProfileBusiness, site: Partial<ProfileBusiness>): ProfileBusiness {
  const own = Object.fromEntries(Object.entries(business).filter(([, value]) => value !== null && value !== undefined && value !== ''));
  return { ...business, ...site, ...own, business_sections: site.business_sections, id: business.id };
}

export default function ProfilePage() {
  return <ErrorBoundary><Profile /></ErrorBoundary>;
}
