'use client';
import { userInitial as initialOf } from '@/lib/userInitial';
import React, { useState, useEffect, useRef } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { entities } from "@/lib/api/entities";
import client from "@/lib/api/client";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Home, Search, MessageCircle, ShoppingBag, Bell, User, UserRound, Plus, TrendingUp, Bookmark, Wallet, Moon, Sun, Languages, ShoppingCart, Tag, Package, ShieldAlert, BarChart3, Store, Flame, Users, ChevronDown, PanelLeftClose, PanelLeftOpen, Menu, X, Gift, LogOut, Lock, Shield, ArrowLeft, Settings, Loader2, Briefcase, Newspaper } from "lucide-react";
import BrandLogo from '@/components/brand/BrandLogo';
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { toggleLanguage } from "@/lib/i18n";
import { useCart } from "@/lib/CartContext";
import { useAuth } from "@/lib/AuthContext";
import { connectSocket, disconnectSocket, resetSocket, getSocket } from "@/lib/socket";
import { useMessagesBadge } from "@/lib/useMessagesBadge";
import PushPermissionBanner from "@/components/PushPermissionBanner";
import WorkspaceSwitcher from "@/components/layout/WorkspaceSwitcher";
import { useProfileView } from "@/lib/ProfileViewContext";
import { useAppStore } from "@/store";
import { isGuestBrowsablePath } from "@/lib/publicPaths";
import { useFeatureFlag } from "@/lib/useFeatureFlag";
import LanguagePickerDialog, { useLanguageShort } from "@/components/i18n/LanguagePicker";
import PhoneSettingsMenu from "@/components/layout/PhoneSettingsMenu";
import { HEX, IDENTITY } from '@/lib/colorTokens';
import { isServerRenderedPublicPage } from '@/lib/serverRenderedPages';
// AccountSettings popup replaced by /settings navigation

/* ── Right Panel — shortcuts, trending, suggestions ── */
/** What a header badge shows: the count, or "9+" above nine. */
export function badgeText(count: number): string {
  return count > 9 ? '9+' : String(count);
}

/**
 * Name for a header icon link with a count badge: the badge's own text is part
 * of the name, so voice users can say what they see (WCAG 2.5.3 Label in Name).
 */
export function countLabel(label: string, count: number, unit: string): string {
  return count > 0 ? `${label}, ${badgeText(count)} ${unit}` : label;
}

function RightPanel({ user }: { user: { full_name?: string; email?: string; role?: string; has_wallet_balance?: boolean } | null }) {
  const { t } = useTranslation();
  // Real hashtag counts only (audit LEGAL-04: the panel used to show invented numbers).
  const [trending, setTrending] = useState<Array<{ name: string; post_count: number }>>([]);
  useEffect(() => {
    let cancelled = false;
    client.get('/api/hashtags/trending')
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        setTrending(data.filter((t) => t && typeof t.name === 'string' && Number(t.post_count) > 0).slice(0, 5));
      })
      .catch(() => { /* no trending panel without data */ });
    return () => { cancelled = true; };
  }, []);
  const quickLinks = [
    { path: "/showrooms",  icon: Store,        label: t('nav.showrooms'),   color: HEX.primary },
    { path: "/marketplace",icon: ShoppingBag,  label: t('nav.marketplace'), color: HEX.primary },
    { path: "/bookmarks",  icon: Bookmark,     label: t('nav.bookmarks'),   color: HEX.primary },
    { path: "/wallet",     icon: Wallet,       label: t('nav.wallet'),      color: HEX.primary },
  ];
  // The wallet only pays out old balances (audit F-047): link it only when there is one.
  const visibleQuickLinks = quickLinks.filter(item =>
    item.path === '/wallet' ? Boolean(user?.has_wallet_balance) : item.path !== '/bookmarks' || Boolean(user));

  return (
    <>
      {/* Quick links */}
      <div className="bg-card dark:bg-card rounded-2xl border border-border/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold">{t('common.quickLinks')}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {visibleQuickLinks.map(item => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                href={item.path}
                className="flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-secondary transition-all text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: item.color + "18" }}>
                  <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                </div>
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Sponsored / Promo */}
      <div className="rounded-2xl border border-primary/20 bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-primary uppercase tracking-wide">{t('common.sponsored')}</span>
          <span className="text-xs text-muted-foreground">{t('common.ad')}</span>
        </div>
        <div className="rounded-xl bg-primary p-3 mb-3 shadow-md shadow-primary/20">
          <p className="text-white font-bold text-sm">Nodbusiness Pro</p>
          <p className="text-white text-xs mt-1 leading-relaxed">{t('shell.proBody')}</p>
        </div>
        <Link href={user ? "/analytics" : "/register"} className="block text-center py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-sm shadow-primary/20 transition-colors">
          {user ? t('common.promoteNow') : t('shell.joinFree')}
        </Link>
      </div>

      {/* Showroom Studio */}
      <div className="bg-card dark:bg-card rounded-2xl border border-border/50 overflow-hidden">
        {/* Header gradient */}
        <div className="bg-primary px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
              <BrandLogo variant="onBlue" className="w-5 h-5" />
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-tight">{t('common.showroomStudio')}</p>
              <p className="text-white text-xs">{t('shell.studioTagline')}</p>
            </div>
          </div>
        </div>
        {/* Template previews — 3 mini skeleton cards */}
        <div className="grid grid-cols-3 gap-1.5 p-3">
          {[
            { label: t('shell.templateShop'),    color: "from-primary-subtle to-primary-subtle" },
            { label: t('shell.templateBlog'),    color: "from-primary-subtle to-primary-subtle" },
            { label: t('shell.templateAgency'),  color: "from-brand-secondary-subtle to-brand-secondary-subtle" },
          ].map(tpl => (
            <div key={tpl.label} className={`rounded-lg overflow-hidden bg-gradient-to-br ${tpl.color} aspect-[3/2] flex flex-col gap-0.5 p-1.5`}>
              <div className="h-2 bg-white/60 rounded-sm w-full" />
              <div className="h-1 bg-white/40 rounded-sm w-3/4" />
              <div className="grid grid-cols-2 gap-0.5 flex-1 mt-0.5">
                <div className="bg-white/50 rounded-sm" />
                <div className="bg-white/50 rounded-sm" />
              </div>
              <p className="text-xs font-semibold text-center text-muted-foreground mt-0.5">{tpl.label}</p>
            </div>
          ))}
        </div>
        <div className="px-3 pb-3">
          <Link
            href={user ? "/showroom/templates" : "/register"}
            className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-all"
          >
            <BrandLogo variant="onBlue" className="w-4 h-4" />
            {user ? t('shell.browseTemplates') : t('shell.createAccountToBuild')}
          </Link>
        </div>
      </div>

      {/* Trending topics: hidden until real posts use hashtags */}
      {trending.length > 0 && (
      <div className="bg-card dark:bg-card rounded-2xl border border-border/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold">{t('shell.trending')}</span>
        </div>
        <div className="space-y-2">
          {trending.map(({ name, post_count }) => {
            const tag = name.startsWith("#") ? name : `#${name}`;
            return (
            <Link key={tag} href={`/hashtag/${tag.slice(1)}`} className="flex items-center justify-between hover:bg-secondary px-2 py-1.5 rounded-lg transition-all group">
              <div>
                <p className="text-xs font-semibold group-hover:text-primary transition-colors">{tag}</p>
                <p className="text-xs text-muted-foreground">{t('shell.posts', { count: post_count })}</p>
              </div>
              <Flame className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          );
          })}
        </div>
        <Link href="/explore" className="block text-center mt-2 text-xs text-primary hover:underline font-medium">
          {t('common.seeAllTrending')}
        </Link>
      </div>
      )}

      {/* Footer links */}
      <div className="px-2">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('shell.footerLinks')}
        </p>
        <p className="text-xs text-muted-foreground mt-1">{t('shell.rights', { year: 2026 })}</p>
      </div>
    </>
  );
}

/* ── ViewTogglePill — Personal | Business sub-row pill ── */
function ViewTogglePill({
  value,
  onChange,
}: {
  value: 'personal' | 'business';
  onChange: (v: 'personal' | 'business') => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mx-2 mt-0.5 mb-1 flex items-center bg-secondary/60 rounded-full p-0.5 ring-1 ring-border/40">
      <button
        onClick={() => onChange('personal')}
        aria-pressed={value === 'personal'}
        className="tap-target flex-1 flex min-h-7 items-center justify-center gap-1 px-2 py-1 rounded-full text-xs font-semibold transition-all"
        style={value === 'personal'
          ? { background: IDENTITY.personal.css, color: 'white' }
          : {}}
      >
        <User className="w-2.5 h-2.5 shrink-0" />
        <span className={value === 'personal' ? 'text-white' : 'text-muted-foreground'}>{t('shell.personal')}</span>
      </button>
      <button
        onClick={() => onChange('business')}
        aria-pressed={value === 'business'}
        className="tap-target flex-1 flex min-h-7 items-center justify-center gap-1 px-2 py-1 rounded-full text-xs font-semibold transition-all"
        style={value === 'business'
          ? { background: IDENTITY.business.css, color: 'white' }
          : {}}
      >
        <Store className="w-2.5 h-2.5 shrink-0" />
        <span className={value === 'business' ? 'text-white' : 'text-muted-foreground'}>{t('nav.business')}</span>
      </button>
    </div>
  );
}


export default function AppLayout({ children }: { children?: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  // Warm backend cache in background — only once per session
  const hasWarmed = useRef(false);
  const router = useRouter();
  const { user, isAuthenticated, authChecked, isLoadingAuth, logout } = useAuth();
  const hasSignedInUser = authChecked && isAuthenticated && Boolean(user);
  // Until the first session check finishes we do not know who this is. A
  // returning user's session is restored through /api/auth/refresh, which can
  // take seconds while the API wakes up; showing "Sign in / Join" meanwhile
  // made signed-in admins see guest prompts next to their own pages. While the
  // check is pending the shell shows neutral placeholders instead.
  const authPending = !authChecked;
  // Pages that need an account (admin, settings, orders…) wait for the check,
  // however long it takes, instead of rendering as a guest after the 4 s grace
  // period (DevOps showed "Read-only" to its admin). Signed-out visitors there
  // are sent to /login by the effect below, so they never see the page either.
  // Public pages keep the grace period so a slow API cannot block them.
  const holdContent = isGuestBrowsablePath(pathname)
    ? isLoadingAuth && !isServerRenderedPublicPage(pathname)
    : !hasSignedInUser;
  const showGuestUi = authChecked && !hasSignedInUser;
  const isDemoSession = user?.demo_session_active === true;
  const { homeFeedMode, setHomeFeedMode, profileViewMode, setProfileViewMode } = useProfileView();
  // Navigation redesign (DECISIONS 2026-11-26): sidebar top Home/Profile/Messages,
  // Friends/Businesses/Marketplace under Discover, Social | Business tabs on the feed,
  // phone bottom bar More/Businesses/Friends/Marketplace/Settings. Off: the earlier layout.
  const navV2 = useFeatureFlag('navigation-v2', true);
  // Language picker in the top bar on every device, where the Messages icon was (DECISIONS 2026-11-26).
  const languagePickerOn = useFeatureFlag('language-picker', true);
  // Settings → Language opens the language picker (language_picker on), or flips EN ⇄ አማ (off).
  const [languageOpen, setLanguageOpen] = useState(false);
  const languageShort = useLanguageShort();
  const openLanguage = () => { if (languagePickerOn) setLanguageOpen(true); else toggleLanguage(); };

  const tr = (key: string) => String(t(key));
  const displayName = typeof user?.full_name === 'string' ? user.full_name : (hasSignedInUser ? tr('shell.account') : authPending ? '\u00a0' : tr('shell.guest'));
  const userEmail = typeof user?.email === 'string' ? user.email : '';
  const userInitial = initialOf(user);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(true);
  const [accountOpen, setAccountOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerSettingsOpen, setDrawerSettingsOpen] = useState(false);
  // The phone drawer is a modal dialog: focus goes in, stays in and comes back (audit NB-332).
  const drawerRef = useRef<HTMLDivElement>(null);
  useDialogFocus(drawerRef, drawerOpen);
  // It is phone-only: close it when the window grows past the phone layout, or focus would stay in a hidden panel.
  useEffect(() => {
    if (!drawerOpen || typeof window.matchMedia !== 'function') return;
    const wide = window.matchMedia('(min-width: 768px)');
    const onChange = () => { if (wide.matches) setDrawerOpen(false); };
    wide.addEventListener?.('change', onChange);
    return () => wide.removeEventListener?.('change', onChange);
  }, [drawerOpen]);
  const [, setHomeTabsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [userProfile, setUserProfile] = useState<{ avatar_url?: string; cover_url?: string; location?: string } | null>(null);
  // Prefer the most recent profile fetch; fall back to the /me response so the
  // avatar is available immediately on login without waiting for a second API call.
  const avatarUrl = userProfile?.avatar_url || user?.avatar_url || '';
  const coverUrl  = userProfile?.cover_url  || user?.cover_url  || '';
  const { cart } = useCart();
  const isShowroomBuilder = pathname === "/showroom/create";
  const isImmersiveRoute = isShowroomBuilder || pathname.startsWith("/messages/");

  const handleLogout = () => {
    setLoggingOut(true);
    resetSocket();
    logout();
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-collapse sidebar when viewport < 1024px (lg breakpoint)
  useEffect(() => {
    const check = () => setSidebarCollapsed(window.innerWidth < 1024);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Escape closes the open menu first, then the drawer (audit NB-070; WCAG
  // 2.1.1). The click-outside overlays are aria-hidden mouse shortcuts.
  useEffect(() => {
    if (!settingsOpen && !drawerSettingsOpen && !drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (settingsOpen) setSettingsOpen(false);
      else if (drawerSettingsOpen) setDrawerSettingsOpen(false);
      else setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [settingsOpen, drawerSettingsOpen, drawerOpen]);

  // Close drawer and home tabs on route change
  useEffect(() => {
    setDrawerOpen(false);
    setDrawerSettingsOpen(false);
    setHomeTabsOpen(false);
  }, [pathname]);

  // Redirect to /login when auth has resolved and user is not authenticated.
  // Guest-browsable paths (feed, marketplace, showrooms, etc.) are exempt —
  // guests see content read-only with sign-up prompts on write actions.
  // Legacy /choose-mode bookmarks are redirected by proxy.ts before rendering.
  useEffect(() => {
    if (
      authChecked &&
      !isAuthenticated &&
      !isGuestBrowsablePath(pathname) &&
      !pathname.startsWith('/choose-mode')
    ) {
      const returnUrl = pathname !== '/login' ? pathname : '/feed';
      router.push(`/login?return=${encodeURIComponent(returnUrl)}`);
    }
  }, [authChecked, isAuthenticated, router, pathname]);

  // Once user is available: check profile, set up socket, load unread count, hydrate bookmarks
  const hydrateBookmarks = useAppStore(s => s.hydrate);
  const messagesBadge = useMessagesBadge(user?.id);
  // Signed out: close the live connection (listeners stay; logout resets the socket).
  useEffect(() => { if (!user) disconnectSocket(); }, [user]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const isChatNote = (n: { type?: string }) => n?.type === 'message' || n?.type === 'inquiry';
    // Message notifications count on the Messages badge, not the bell, and stay
    // quiet while that chat is already open.
    const onNotification = (notif: { type?: string; title: string; body?: string; link?: string }) => {
      if (isChatNote(notif) && notif.link && pathnameRef.current === notif.link) return;
      if (!isChatNote(notif)) setUnreadCount(c => c + 1);
      toast(notif.title, {
        description: notif.body || undefined,
        duration: 5000,
        action: notif.link
          ? { label: String(t('common.view')), onClick: () => { router.push(notif.link!); } }
          : undefined,
      });
    };
    // Fire these in parallel — don't wait for the profile fetch to update the bell badge
    hydrateBookmarks();
    loadUnreadCount(user);
    entities.UserProfile.filter({ user_id: user.id }).then(profiles => {
      if (!active) return;
      if (profiles.length === 0 && pathnameRef.current !== "/onboarding") {
        router.push("/onboarding");
        return;
      }
      connectSocket();
      getSocket().on("new_notification", onNotification);
    });

    // Warm backend cache in background — only once per session
    if (!hasWarmed.current) {
      hasWarmed.current = true;
      client.get('/api/trending/warm').catch(() => {});
      client.get('/api/trending').catch(() => {});
      client.get('/api/posts?limit=10').catch(() => {});
    }
    // Load user profile for avatar/cover in drawer
    client.get(`/api/profiles?user_id=${user.id}&limit=1`).then(r => {
      const profiles = Array.isArray(r.data) ? r.data : [];
      if (profiles[0]) {
        const p = profiles[0];
        const av = Array.isArray(p.avatar_url) ? p.avatar_url[0] : p.avatar_url;
        const cv = Array.isArray(p.cover_url) ? p.cover_url[0] : p.cover_url;
        // The profile's location text lets the language picker suggest languages without asking for location.
        setUserProfile({ avatar_url: av || '', cover_url: cv || '', location: typeof p.location === 'string' ? p.location : '' });
      }
    }).catch(() => {});

    return () => {
      active = false;
      getSocket().off("new_notification", onNotification);
    };
  }, [user, hydrateBookmarks, router, t]);

  useEffect(() => {
    if (!user) return;
    // Keep a fallback poll every 5 minutes in case socket drops
    const interval = setInterval(() => loadUnreadCount(user), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  const loadUnreadCount = async (_u?: any) => {
    try {
      // Use the lightweight unread-count endpoint instead of loading 60 full
      // notification objects just to count them.
      const { data } = await client.get('/api/notifications/unread-count');
      setUnreadCount(typeof data?.count === 'number' ? data.count : 0);
    } catch {}
  };

  type NavItem = { path: string; icon: React.ElementType; label: string; badge?: number | null };
  const navItem: Record<'home' | 'explore' | 'friends' | 'businesses' | 'marketplace' | 'messages' | 'profile' | 'showrooms', NavItem> = {
    home:        { path: "/feed",        icon: Home,          label: tr('nav.home') },
    explore:     { path: "/explore",     icon: TrendingUp,    label: tr('nav.explore') },
    friends:     { path: "/friends",     icon: Users,         label: tr('nav.friends') },
    businesses:  { path: "/businesses",  icon: Store,         label: tr('nav.businesses') },
    marketplace: { path: "/marketplace", icon: ShoppingBag,   label: tr('nav.marketplace') },
    messages:    { path: "/messages",    icon: MessageCircle, label: tr('nav.messages'), badge: messagesBadge.chats || null },
    profile:     { path: "/profile",     icon: User,          label: tr('nav.profile') },
    showrooms:   { path: "/showrooms",   icon: BrandLogo,     label: tr('nav.showrooms') },
  };
  const mainNavItems = navV2
    ? [navItem.home, navItem.profile, navItem.messages]
    : [navItem.home, navItem.explore, navItem.friends, navItem.businesses, navItem.marketplace, navItem.messages, navItem.profile];
  const onlyGuestBrowsable = <T extends { path: string }>(items: T[]) =>
    hasSignedInUser ? items : items.filter(item => isGuestBrowsablePath(item.path));
  const visibleMainNavItems = onlyGuestBrowsable(mainNavItems);

  // Discover: Explore is gone with navigation_v2; Friends, Businesses and
  // Marketplace live here so every screen size can still reach them.
  const extraNavItems = onlyGuestBrowsable(navV2
    ? [navItem.showrooms, navItem.friends, navItem.businesses, navItem.marketplace]
    : [navItem.showrooms]);

  const accountItems = [
    { path: "/orders",   icon: Package,     label: tr('nav.orders') },
    { path: "/cart",     icon: ShoppingCart, label: tr('common.cart'), badge: cart.count > 0 ? cart.count : null },
    ...(user?.has_wallet_balance ? [{ path: "/wallet", icon: Wallet, label: tr('nav.wallet') }] : []),
    { path: "/referral", icon: Gift,         label: tr('common.referral') },
    { path: "/coupons",  icon: Tag,          label: tr('common.coupons') },
    { path: "/privacy",  icon: Shield,       label: tr('shell.privacy') },
  ];

  const isActive = (path: string) => {
    if (path === "/feed") return pathname === "/feed" || pathname === "/";
    return pathname.startsWith(path);
  };

  // The sidebar has ~20 links. Prefetching all of them as they enter the
  // viewport cost ~40 requests on every page load (heavy on slow mobile data),
  // so they prefetch on intent instead: hover, keyboard focus or touch.
  const prefetchOnIntent = (path: string) => () => { try { router.prefetch(path); } catch { /* best effort */ } };
  const NavLink = ({ path, icon: Icon, label, badge }: { path: string; icon: any; label: string; badge?: number | null }) => (
    <Link
      href={path}
      prefetch={false}
      onMouseEnter={prefetchOnIntent(path)}
      onFocus={prefetchOnIntent(path)}
      onTouchStart={prefetchOnIntent(path)}
      title={sidebarCollapsed ? label : undefined}
      aria-current={isActive(path) ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-xl transition-all text-sm font-medium group relative
        ${sidebarCollapsed ? "justify-center px-0 py-2.5 mx-1" : "px-3 py-2"}
        ${isActive(path)
          ? "bg-primary-subtle text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {!sidebarCollapsed && <span className="truncate">{label}</span>}
      {!sidebarCollapsed && badge ? (
        <span className="ml-auto w-5 h-5 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center shrink-0">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
      {sidebarCollapsed && badge ? (
        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full" />
      ) : null}
      {sidebarCollapsed && (
        <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
          {label}
        </span>
      )}
    </Link>
  );

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      {/* ── Header ── */}
      <header data-page-guide="app-header" className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="w-full px-4 h-14 flex items-center gap-3">
          {/* Sidebar toggle button — desktop only */}
          <button
            onClick={() => setSidebarCollapsed(v => !v)}
            className="hidden md:flex p-2 rounded-xl hover:bg-secondary transition-colors shrink-0"
            title={sidebarCollapsed ? tr('shell.expandSidebar') : tr('shell.collapseSidebar')}
            aria-label={tr('shell.toggleSidebar')}
          >
            {sidebarCollapsed
              ? <PanelLeftOpen className="w-4 h-4 text-muted-foreground" />
              : <PanelLeftClose className="w-4 h-4 text-muted-foreground" />
            }
          </button>

          {/* Logo */}
          <Link href="/feed" aria-label={tr('shell.homeLink')} className={`flex items-center gap-2 shrink-0 transition-all w-8 ${sidebarCollapsed ? "md:w-8" : "md:w-44"}`}>
            <BrandLogo size={32} label="Nodbusiness" className="w-8 h-8 shadow-sm" />
            {!sidebarCollapsed && (
              <span className="hidden md:inline font-body text-lg font-black tracking-tight text-primary whitespace-nowrap">
                Nodbusiness
              </span>
            )}
          </Link>

          {/* Desktop Search — expands overlay on focus */}
          <div className="hidden md:flex flex-1 max-w-sm relative">
            {searchOpen ? (
              /* Expanded overlay mode — covers right icons */
              <div className="absolute right-0 top-1/2 -translate-y-1/2 z-50" style={{ width: 'calc(100% + 280px)' }}>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const q = (e.currentTarget.elements.namedItem('q') as HTMLInputElement)?.value?.trim();
                    if (q) { setSearchOpen(false); router.push(`/search?q=${encodeURIComponent(q)}`); }
                  }}
                  className="relative"
                >
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                  <input
                    name="q"
                    type="search"
                    aria-label={tr('common.search')}
                      // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the search box the user opened (audit NB-070)
                      autoFocus
                    enterKeyHint="search"
                    placeholder={tr('common.searchPlaceholder')}
                    className="w-full pl-9 pr-10 bg-background border border-border rounded-full h-9 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 shadow-md transition-all"
                    onKeyDown={e => { if (e.key === 'Escape') setSearchOpen(false); }}
                  />
                  <button type="button" onClick={() => setSearchOpen(false)} aria-label={t('shell.closeSearch')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              </div>
            ) : (
              <button
                onClick={() => setSearchOpen(true)}
                className="flex items-center gap-2 w-full pl-9 pr-4 bg-secondary border border-border rounded-full h-9 text-sm text-muted-foreground hover:bg-secondary/80 hover:border-border/80 transition-all relative"
              >
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" />
                {tr('common.searchPlaceholder')}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 ml-auto">
            {/* Mobile search — full-width overlay when open */}
            {searchOpen && (
              <div className="fixed inset-x-0 top-0 z-fullscreen h-14 bg-background border-b border-border flex items-center px-3 gap-2 shadow-lg">
                <form className="flex-1"
                  onSubmit={e => {
                    e.preventDefault();
                    const q = (e.currentTarget.elements.namedItem('mq') as HTMLInputElement)?.value?.trim();
                    if (q) { setSearchOpen(false); router.push(`/search?q=${encodeURIComponent(q)}`); }
                  }}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                    <input name="mq" type="search" aria-label={tr('common.search')}
                      // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the search box the user opened (audit NB-070)
                      autoFocus enterKeyHint="search"
                      placeholder={tr('common.searchPlaceholder')}
                      onKeyDown={e => { if (e.key === 'Escape') setSearchOpen(false); }}
                      className="w-full pl-9 pr-4 h-10 bg-secondary border border-border rounded-full text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all" />
                  </div>
                </form>
                <button onClick={() => setSearchOpen(false)} aria-label={t('shell.closeSearch')} className="p-2 rounded-full hover:bg-secondary transition-colors shrink-0 text-foreground">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            )}
            {/* Mobile search icon (hidden when overlay is open) */}
            {!searchOpen && (
              <button onClick={() => setSearchOpen(true)} className="md:hidden p-2 rounded-full hover:bg-secondary transition-colors" aria-label={tr('nav.search')}>
                <Search className="w-5 h-5 text-muted-foreground" />
              </button>
            )}
            {hasSignedInUser ? (
              <>
                <Link href="/cart" className="relative p-2 rounded-full hover:bg-secondary transition-colors" aria-label={countLabel(tr('common.cart'), cart.count, tr('shell.items'))}>
                  <ShoppingCart className="w-5 h-5 text-muted-foreground" />
                  {cart.count > 0 && <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center">{badgeText(cart.count)}</span>}
                </Link>
                {/* navigation_v2: Messages moves to the sidebar / More (its unread count shows on More). */}
                {!navV2 && (
                <Link href="/messages" className="relative p-2 rounded-full hover:bg-secondary transition-colors md:hidden"
                  aria-label={countLabel(tr('nav.messages'), messagesBadge.chats, tr('shell.unread'))}>
                  <MessageCircle className="w-5 h-5 text-muted-foreground" />
                  {messagesBadge.chats > 0 && <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center">{badgeText(messagesBadge.chats)}</span>}
                </Link>
                )}
                <Link href="/notifications" className="relative p-2 rounded-full hover:bg-secondary transition-colors" aria-label={countLabel(tr('nav.notifications'), unreadCount, tr('shell.unread'))}>
                  <Bell className="w-5 h-5 text-muted-foreground" />
                  {unreadCount > 0 && <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center">{badgeText(unreadCount)}</span>}
                </Link>
                <Link href="/bookmarks" className="p-2 rounded-full hover:bg-secondary transition-colors flex items-center justify-center" aria-label={tr('nav.bookmarks')}>
                  <Bookmark className="w-5 h-5 text-muted-foreground" />
                </Link>
                <Link href="/profile" aria-label={String(t('shell.profileOf', { name: displayName }))} className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-semibold shrink-0 overflow-hidden ml-1">
                  {avatarUrl
                    ? <Image src={avatarUrl} alt={displayName} width={32} height={32} className="w-full h-full object-cover" unoptimized />
                    : userInitial}
                </Link>
              </>
            ) : authPending ? (
              <span aria-hidden="true" data-testid="auth-pending" className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-secondary" />
            ) : (
              <>
                <Link
                  href="/landing"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:px-3 sm:text-sm"
                  aria-label={tr('shell.backToLanding')}
                >
                  <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden whitespace-nowrap min-[360px]:inline">{tr('shell.landing')}</span>
                </Link>
                <Link href={`/login?return=${encodeURIComponent(pathname)}`} className="inline-flex h-9 items-center justify-center rounded-xl px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:px-3 sm:text-sm">{tr('shell.signIn')}</Link>
                <Link href="/register" className="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-2.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover sm:px-3 sm:text-sm">{tr('shell.join')}</Link>
                {authChecked && <span role="img" title={tr('shell.browsingAsGuest')} aria-label={tr('shell.guestSession')} className="ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground">
                  <UserRound className="h-4 w-4" />
                </span>}
              </>
            )}
          </div>
        </div>

      </header>

      {/* ── Body: sidebar + main + right panel ── */}
      <div className="flex flex-1 w-full">

        {/* ── Left Sidebar (desktop only) ── */}
        <nav data-page-guide="desktop-navigation" aria-label={tr('shell.mainNavigation')} className={`hidden md:flex fixed left-0 top-14 bottom-0 bg-card border-r border-border flex-col z-40 transition-all duration-200
          ${sidebarCollapsed ? "w-14" : "w-56"}`}>

          {/* ── Profile header — matches mobile drawer ── */}
          {!sidebarCollapsed && (
            <div className="shrink-0">
              {/* Cover + avatar */}
              <div className="relative h-20 bg-primary">
                {coverUrl && (
                  <Image src={coverUrl} alt="" fill className="object-cover" unoptimized />
                )}
                <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/30 to-transparent" />
                {/* Avatar overlapping cover */}
                {hasSignedInUser ? (
                  <Link href="/profile" aria-label={String(t('shell.profileOf', { name: displayName }))} className="absolute -bottom-5 left-4 w-10 h-10 rounded-xl ring-2 ring-card overflow-hidden bg-primary flex items-center justify-center text-white font-bold text-sm shadow-lg shrink-0">
                    {avatarUrl
                      ? <Image src={avatarUrl} alt={displayName} width={40} height={40} className="w-full h-full object-cover" unoptimized />
                      : userInitial}
                  </Link>
                ) : (
                  <div role="img" aria-label={tr('shell.guestSession')} title={tr('shell.browsingAsGuest')} className="absolute -bottom-5 left-4 w-10 h-10 rounded-xl ring-2 ring-card overflow-hidden bg-muted-foreground flex items-center justify-center text-white shadow-lg shrink-0">
                    <UserRound className="h-5 w-5" />
                  </div>
                )}
              </div>
              {/* Name + email row */}
              <div className="pt-7 pb-2 px-4 border-b border-border/40">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="text-xs font-bold truncate text-foreground leading-tight">{displayName}</p>
                  {isDemoSession && <span className="shrink-0 rounded-full bg-primary-subtle px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-primary-subtle-foreground">{tr('shell.demo')}</span>}
                </div>
                <p className="text-xs text-muted-foreground truncate">{hasSignedInUser ? (isDemoSession ? tr('shell.practiceSession') : userEmail) : authPending ? '\u00a0' : tr('shell.readOnlyGuest')}</p>
              </div>
            </div>
          )}

          {/* ── Collapsed avatar ── */}
          {sidebarCollapsed && (
            <div className="shrink-0 flex justify-center pt-3 pb-2 border-b border-border/40">
              {hasSignedInUser ? <Link href="/profile" aria-label={String(t('shell.profileOf', { name: displayName }))} className="relative group">
                <div className="w-9 h-9 rounded-xl ring-2 ring-border overflow-hidden bg-primary flex items-center justify-center text-white font-bold text-sm">
                  {avatarUrl
                    ? <Image src={avatarUrl} alt={displayName} width={36} height={36} className="w-full h-full object-cover" unoptimized />
                    : userInitial}
                </div>
                <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
                  {displayName}
                </span>
              </Link> : (
                <div role="img" title={tr('shell.browsingAsGuest')} aria-label={tr('shell.guestSession')} className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-border bg-secondary text-muted-foreground">
                  <UserRound className="h-4 w-4" />
                </div>
              )}
            </div>
          )}

          {/* ── Nav links ── */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 space-y-0.5 scrollbar-thin">
            {visibleMainNavItems.map(item => (
              <React.Fragment key={item.path}>
                <NavLink {...item} />
                {/* Personal | Business pill — under Home, only when Home is active */}
                {!navV2 && item.path === '/feed' && isAuthenticated && !sidebarCollapsed && isActive('/feed') && (
                  <ViewTogglePill
                    value={homeFeedMode}
                    onChange={(v) => { if (v !== homeFeedMode) setHomeFeedMode(v); }}
                  />
                )}
                {/* Personal | Business pill — under Profile, only when Profile is active */}
                {!navV2 && item.path === '/profile' && !sidebarCollapsed && isActive('/profile') && (
                  <ViewTogglePill
                    value={profileViewMode}
                    onChange={(v) => {
                      if (v === profileViewMode) return;
                      setProfileViewMode(v);
                      // Only push if not already on profile — avoids re-triggering useSearchParams
                      if (!pathname.startsWith('/profile')) {
                        router.push(`/profile?view=${v}`);
                      }
                    }}
                  />
                )}
              </React.Fragment>
            ))}

            <div className="my-2 border-t border-border/40" />

            {hasSignedInUser && <>
            {/* Create Showroom */}
            <Link
              href="/showroom/create?step=3"
              prefetch={false}
              onMouseEnter={prefetchOnIntent("/showroom/create?step=3")}
              onFocus={prefetchOnIntent("/showroom/create?step=3")}
              onTouchStart={prefetchOnIntent("/showroom/create?step=3")}
              title={sidebarCollapsed ? t('common.createShowroom') : undefined}
              className={`relative flex items-center gap-3 rounded-xl bg-primary text-white text-sm font-semibold hover:opacity-90 transition-all shadow-sm group
                ${sidebarCollapsed ? "justify-center px-0 py-2.5 mx-1" : "px-3 py-2"}`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>{t('common.createShowroom')}</span>}
              {sidebarCollapsed && (
                <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
                  {t('common.createShowroom')}
                </span>
              )}
            </Link>

            {/* Showroom Studio */}
            <Link
              href="/showroom/templates"
              prefetch={false}
              onMouseEnter={prefetchOnIntent("/showroom/templates")}
              onFocus={prefetchOnIntent("/showroom/templates")}
              onTouchStart={prefetchOnIntent("/showroom/templates")}
              title={sidebarCollapsed ? t('common.showroomStudio') : undefined}
              aria-current={isActive('/showroom/templates') ? 'page' : undefined}
              className={`relative flex items-center gap-3 rounded-xl transition-all text-sm font-medium group
                ${sidebarCollapsed ? "justify-center px-0 py-2.5 mx-1" : "px-3 py-2"}
                ${isActive('/showroom/templates') ? 'bg-primary-subtle text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
            >
              <BrandLogo className="w-4 h-4 shrink-0 text-primary" />
              {!sidebarCollapsed && <span>{t('common.showroomStudio')}</span>}
              {sidebarCollapsed && (
                <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
                  {t('common.showroomStudio')}
                </span>
              )}
            </Link>
            </>}

            <div className="my-2 border-t border-border/40" />

            {/* Discover */}
            {!sidebarCollapsed && (
              <button
                onClick={() => setDiscoverOpen(v => !v)}
                className="w-full flex min-h-9 items-center justify-between px-3 py-1 group"
                aria-expanded={discoverOpen}
              >
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider group-hover:text-foreground transition-colors">{tr('common.discover')}</p>
                <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform duration-200 ${discoverOpen ? 'rotate-0' : '-rotate-90'}`} />
              </button>
            )}
            {(sidebarCollapsed || discoverOpen) && extraNavItems.map(item => <NavLink key={item.path} {...item} />)}

            <div className="my-2 border-t border-border/40" />

            {showGuestUi && !sidebarCollapsed && (
              <div className="mx-1 my-3 rounded-2xl border border-primary/30 bg-primary-subtle p-3">
                <p className="text-xs font-bold text-foreground">{tr('shell.browsingAsAGuest')}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tr('shell.guestHint')}</p>
                <div className="mt-3 flex gap-2">
                  <Link href={`/login?return=${encodeURIComponent(pathname)}`} className="flex-1 rounded-lg border border-border bg-background px-2 py-2 text-center text-xs font-semibold text-foreground hover:bg-secondary">{tr('shell.signIn')}</Link>
                  <Link href="/register" className="flex-1 rounded-lg bg-primary px-2 py-2 text-center text-xs font-semibold text-primary-foreground hover:bg-primary-hover">{tr('shell.joinFree')}</Link>
                </div>
                <Link href="/landing" className="mt-2 block rounded-lg px-2 py-1.5 text-center text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground">{tr('shell.backToLanding')}</Link>
              </div>
            )}

            {/* My Account */}
            {hasSignedInUser && !sidebarCollapsed && (
              <button
                onClick={() => setAccountOpen(v => !v)}
                className="w-full flex min-h-9 items-center justify-between px-3 py-1 group"
                aria-expanded={accountOpen}
              >
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider group-hover:text-foreground transition-colors">{tr('common.myAccount')}</p>
                <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform duration-200 ${accountOpen ? 'rotate-0' : '-rotate-90'}`} />
              </button>
            )}
            {hasSignedInUser && (sidebarCollapsed || accountOpen) && accountItems.map(item => <NavLink key={item.path} {...item} />)}

            <div className="h-4" />
          </div>

          {/* ── Sidebar footer — settings + logout ── */}
          <div className="border-t border-border px-2 py-2 shrink-0 relative">
            {/* Settings popup panel — appears above footer (or to the right when collapsed) */}
            {settingsOpen && (
              <>
                {/* Backdrop */}
                <div aria-hidden="true" className="fixed inset-0 z-40" onClick={() => setSettingsOpen(false)} />
                <div
                  className="absolute z-50 border border-border rounded-2xl shadow-2xl overflow-hidden"
                  style={{
                    backgroundColor: 'hsl(var(--card))',
                    ...(sidebarCollapsed
                      ? { bottom: 0, left: '100%', marginLeft: '8px', width: '220px' }
                      : { bottom: '100%', left: '8px', right: '8px', marginBottom: '8px' }),
                  }}
                >
                  <div className="px-3 pt-3 pb-1">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{tr('nav.settings')}</p>
                  </div>

                  {/* Language */}
                  <button
                    onClick={() => { if (languagePickerOn) setSettingsOpen(false); openLanguage(); }}
                    aria-haspopup={languagePickerOn ? 'dialog' : undefined}
                    className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-secondary transition-colors text-sm"
                  >
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <Languages className="w-4 h-4 shrink-0" />
                      <span>{tr('shell.language')}</span>
                    </div>
                    <span className="text-xs font-semibold text-foreground bg-secondary border border-border rounded-full px-2 py-0.5">
                      {languagePickerOn ? languageShort : (i18n.language === 'am' ? 'አማ' : 'EN')}
                    </span>
                  </button>

                  {/* Theme */}
                  <button
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-secondary transition-colors text-sm"
                  >
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      {mounted && theme === 'dark'
                        ? <Sun className="w-4 h-4 shrink-0 text-primary" />
                        : <Moon className="w-4 h-4 shrink-0" />}
                      <span>{tr('shell.theme')}</span>
                    </div>
                    <span className="text-xs font-semibold text-foreground bg-secondary border border-border rounded-full px-2 py-0.5">
                      {mounted ? (theme === 'dark' ? tr('shell.dark') : tr('shell.light')) : '…'}
                    </span>
                  </button>

                  {hasSignedInUser && <>
                  <div className="mx-3 my-1 border-t border-border/40" />

                  {/* Account Settings */}
                  <Link
                    href="/account"
                    onClick={() => setSettingsOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground"
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>{tr('shell.accountSettings')}</span>
                  </Link>

                  {/* Analytics */}
                  <Link
                    href="/analytics"
                    onClick={() => setSettingsOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground"
                  >
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{tr('common.analytics')}</span>
                  </Link>

                  {/* Admin Panel — admin only */}
                  {user?.role === 'admin' && (
                    <Link
                      href="/admin"
                      onClick={() => setSettingsOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground"
                    >
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{tr('common.adminPanel')}</span>
                    </Link>
                  )}
                  </>}

                  <div className="h-1" />
                </div>
              </>
            )}

            <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-1' : 'gap-1'}`}>
              {/* Settings button */}
              <button
                onClick={() => setSettingsOpen(v => !v)}
                title={sidebarCollapsed ? tr('nav.settings') : undefined}
                aria-label={tr('nav.settings')}
                aria-expanded={settingsOpen}
                className={`relative flex items-center rounded-xl transition-colors font-medium group
                  ${settingsOpen ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}
                  ${sidebarCollapsed ? 'justify-center gap-2.5 px-0 py-2.5 flex-1 w-full text-sm' : !hasSignedInUser ? 'min-w-0 justify-center gap-1 px-1.5 py-2 flex-1 text-xs whitespace-nowrap' : 'gap-2.5 px-3 py-2 flex-1 text-sm'}`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className={!hasSignedInUser ? 'whitespace-nowrap' : undefined}>{tr('nav.settings')}</span>}
                {sidebarCollapsed && (
                  <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg">
                    {tr('nav.settings')}
                  </span>
                )}
              </button>

              {hasSignedInUser ? (
                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  title={sidebarCollapsed ? tr('shell.logOut') : undefined}
                  aria-label={tr('shell.logOut')}
                  className={`flex items-center gap-2.5 rounded-xl hover:bg-destructive/10 hover:text-destructive transition-colors text-muted-foreground text-sm font-medium ${sidebarCollapsed ? 'justify-center px-0 py-2.5 flex-1 w-full' : 'px-3 py-2 flex-1'} ${loggingOut ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  {loggingOut
                    ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                    : <LogOut className="w-4 h-4 shrink-0" />}
                  {!sidebarCollapsed && <span>{loggingOut ? tr('shell.signingOut') : tr('shell.logOut')}</span>}
                </button>
              ) : authPending ? (
                <span aria-hidden="true" className={`animate-pulse rounded-xl bg-secondary ${sidebarCollapsed ? 'h-9 w-full' : 'h-8 flex-1'}`} />
              ) : (
                <>
                  <Link href={`/login?return=${encodeURIComponent(pathname)}`} title={sidebarCollapsed ? tr('shell.signIn') : undefined} aria-label={tr('shell.signIn')} className={`flex min-w-0 items-center rounded-xl text-muted-foreground font-medium hover:bg-secondary hover:text-foreground whitespace-nowrap ${sidebarCollapsed ? 'justify-center gap-2.5 px-0 py-2.5 flex-1 w-full text-sm' : 'justify-center gap-1.5 px-1.5 py-2 flex-1 text-xs'}`}>
                    <User className="w-4 h-4 shrink-0" />{!sidebarCollapsed && <span>{tr('shell.signIn')}</span>}
                  </Link>
                  {!sidebarCollapsed && <Link href="/register" aria-label={tr('shell.joinFree')} className="min-w-0 flex-1 whitespace-nowrap rounded-xl bg-primary px-1.5 py-2 text-center text-xs font-semibold text-primary-foreground hover:bg-primary-hover">{tr('shell.joinFree')}</Link>}
                </>
              )}
            </div>
          </div>
        </nav>

        {/* ── Main content ── */}
        <main id="main-content" tabIndex={-1} data-page-guide="main-content" className={`outline-none flex-1 min-w-0 transition-all duration-200
          ${sidebarCollapsed ? "md:ml-14" : "md:ml-56"}
          xl:mr-72
          ${isImmersiveRoute
            ? 'overflow-hidden'
            : 'app-main-safe-padding px-4 py-4'}`}>
          <WorkspaceSwitcher />
          {holdContent ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : (
            children
          )}
        </main>

        {/* ── Right Panel (xl screens only, like Facebook) ── */}
        <aside className="hidden xl:flex fixed right-0 top-14 bottom-0 w-72 flex-col gap-4 px-4 py-4 overflow-y-auto border-l border-border bg-background">
          <RightPanel user={user} />
        </aside>
      </div>

      {/* ── Mobile Bottom Nav + More Sheet ── */}
      {!isShowroomBuilder && !isImmersiveRoute && (
        <>
          {/* ── Mobile Side Drawer — full height, slides from left ── */}
          {drawerOpen && (
            <>
              {/* Backdrop — click to close */}
              <div
                aria-hidden="true"
                className="fixed inset-0 z-drawer-backdrop bg-black/50 md:hidden"
                onClick={() => setDrawerOpen(false)}
              />
              {/* Panel — full height, same width as screen minus a handle strip */}
              <div ref={drawerRef} role="dialog" aria-modal="true" aria-label={tr('nav.more')} tabIndex={-1}
                className="outline-none fixed inset-y-0 left-0 z-drawer md:hidden bg-white dark:bg-card w-[84vw] max-w-sm flex flex-col shadow-2xl">

                {/* ── Cover photo + avatar inside it — full width, no side padding ── */}
                <div className="relative h-40 shrink-0 bg-primary">
                  {coverUrl && (
                    <Image src={coverUrl} alt="" fill className="object-cover" unoptimized />
                  )}
                  {/* Dark gradient at bottom so avatar stands out */}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 to-transparent" />

                  {/* Back button — top-left */}
                  <button
                    onClick={() => setDrawerOpen(false)}
                    className="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center backdrop-blur-sm transition-colors z-10"
                    aria-label={tr('shell.closeMenu')}
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>

                  {/* Avatar — bottom-left, INSIDE the cover area */}
                  {hasSignedInUser ? (
                    <Link href="/profile" onClick={() => setDrawerOpen(false)}
                      className="absolute bottom-3 left-4 w-16 h-16 rounded-2xl ring-3 ring-white/70 overflow-hidden bg-primary flex items-center justify-center text-white text-2xl font-bold shadow-xl">
                      {avatarUrl
                        ? <Image src={avatarUrl} alt={displayName} width={64} height={64} className="w-full h-full object-cover" unoptimized />
                        : userInitial}
                    </Link>
                  ) : (
                    <div role="img" aria-label={tr('shell.guestSession')} className="absolute bottom-3 left-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted-foreground text-white shadow-xl">
                      <UserRound className="h-8 w-8" />
                    </div>
                  )}

                  {/* Name + email — bottom-right of cover, overlaid on gradient */}
                  <div className="absolute bottom-3 left-24 right-3 min-w-0">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="text-sm font-bold text-white truncate leading-tight drop-shadow-sm">{displayName}</p>
                      {isDemoSession && <span className="shrink-0 rounded-full bg-primary/20 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">{tr('shell.demo')}</span>}
                    </div>
                    <p className="text-xs text-white truncate drop-shadow-sm">{isDemoSession ? tr('shell.practiceSession') : userEmail}</p>
                  </div>
                </div>

                {/* ── Scrollable nav list ── */}
                <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5 bg-white dark:bg-card">

                  {/* Main nav items */}
                  {visibleMainNavItems.map(({ path, icon: Icon, label, badge }) => (
                    <React.Fragment key={path}>
                      <Link href={path} onClick={() => setDrawerOpen(false)} aria-current={isActive(path) ? 'page' : undefined}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium ${isActive(path) ? 'bg-primary/10 text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary' : 'text-muted-foreground dark:text-muted-foreground hover:bg-secondary dark:hover:bg-secondary hover:text-foreground dark:hover:text-foreground'}`}>
                        <Icon className="w-4 h-4 shrink-0" /><span className="flex-1">{label}</span>
                        {badge ? <span className="w-5 h-5 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center shrink-0">{badge > 9 ? '9+' : badge}</span> : null}
                      </Link>
                      {/* Personal | Business pill — under Home in drawer */}
                      {!navV2 && path === '/feed' && isAuthenticated && isActive('/feed') && (
                        <ViewTogglePill
                          value={homeFeedMode}
                          onChange={(v) => { if (v !== homeFeedMode) setHomeFeedMode(v); }}
                        />
                      )}
                      {/* Personal | Business pill — under Profile in drawer */}
                      {!navV2 && path === '/profile' && isActive('/profile') && (
                        <ViewTogglePill
                          value={profileViewMode}
                          onChange={(v) => {
                            if (v === profileViewMode) return;
                            setProfileViewMode(v);
                            setDrawerOpen(false);
                            if (!pathname.startsWith('/profile')) {
                              router.push(`/profile?view=${v}`);
                            }
                          }}
                        />
                      )}
                    </React.Fragment>
                  ))}

                  {/* Create Showroom + Studio */}
                  {hasSignedInUser && <>
                  <div className="my-2 border-t border-border dark:border-border" />
                  <Link href="/showroom/create?step=3" onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold shadow-sm">
                    <Plus className="w-4 h-4 shrink-0" /><span>{tr('common.createShowroom')}</span>
                  </Link>
                  <Link href="/showroom/templates" onClick={() => setDrawerOpen(false)} aria-current={isActive('/showroom/templates') ? 'page' : undefined}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium ${isActive('/showroom/templates') ? 'bg-primary/10 text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary' : 'text-muted-foreground dark:text-muted-foreground hover:bg-secondary dark:hover:bg-secondary hover:text-foreground dark:hover:text-foreground'}`}>
                    <BrandLogo className="w-4 h-4 shrink-0 text-primary" /><span>{tr('common.showroomStudio')}</span>
                  </Link>
                  </>}

                  {/* DISCOVER — collapsible, matches desktop */}
                  {hasSignedInUser ? <>
                  <div className="my-2 border-t border-border dark:border-border" />
                  <button
                    onClick={() => setDiscoverOpen(v => !v)}
                    className="w-full flex min-h-9 items-center justify-between px-3 py-1 group"
                  >
                    <p className="text-xs font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider group-hover:text-foreground transition-colors">{tr('common.discover')}</p>
                    <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform duration-200 ${discoverOpen ? 'rotate-0' : '-rotate-90'}`} />
                  </button>
                  {discoverOpen && extraNavItems.map(({ path, icon: Icon, label }) => (
                    <Link key={path} href={path} onClick={() => setDrawerOpen(false)} aria-current={isActive(path) ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium ${isActive(path) ? 'bg-primary/10 text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary' : 'text-muted-foreground dark:text-muted-foreground hover:bg-secondary dark:hover:bg-secondary hover:text-foreground dark:hover:text-foreground'}`}>
                      <Icon className="w-4 h-4 shrink-0" /><span>{label}</span>
                    </Link>
                  ))}

                  {/* MY ACCOUNT — collapsible, matches desktop */}
                  <div className="my-2 border-t border-border dark:border-border" />
                  <button
                    onClick={() => setAccountOpen(v => !v)}
                    className="w-full flex min-h-9 items-center justify-between px-3 py-1 group"
                  >
                    <p className="text-xs font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider group-hover:text-foreground transition-colors">{tr('common.myAccount')}</p>
                    <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform duration-200 ${accountOpen ? 'rotate-0' : '-rotate-90'}`} />
                  </button>
                  {accountOpen && accountItems.map(({ path, icon: Icon, label, badge }) => (
                    <Link key={path} href={path} onClick={() => setDrawerOpen(false)} aria-current={isActive(path) ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium ${isActive(path) ? 'bg-primary/10 text-primary relative font-semibold before:absolute before:start-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary' : 'text-muted-foreground dark:text-muted-foreground hover:bg-secondary dark:hover:bg-secondary hover:text-foreground dark:hover:text-foreground'}`}>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1">{label}</span>
                      {badge && <span className="w-5 h-5 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center shrink-0">{badge > 9 ? '9+' : badge}</span>}
                    </Link>
                  ))}
                  </> : authPending ? null : (
                    <div className="my-3 rounded-2xl border border-primary/30 bg-primary-subtle p-3">
                      <p className="text-xs font-bold text-foreground">{tr('shell.browsingAsAGuest')}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{tr('shell.guestHint')}</p>
                      <div className="mt-3 flex gap-2">
                        <Link href={`/login?return=${encodeURIComponent(pathname)}`} onClick={() => setDrawerOpen(false)} className="flex-1 rounded-lg border border-border bg-background px-2 py-2 text-center text-xs font-semibold">{tr('shell.signIn')}</Link>
                        <Link href="/register" onClick={() => setDrawerOpen(false)} className="flex-1 rounded-lg bg-primary px-2 py-2 text-center text-xs font-semibold text-primary-foreground">{tr('shell.joinFree')}</Link>
                      </div>
                      <Link href="/landing" onClick={() => setDrawerOpen(false)} className="mt-2 block rounded-lg px-2 py-1.5 text-center text-xs font-medium text-muted-foreground hover:bg-background hover:text-foreground">{tr('shell.backToLanding')}</Link>
                    </div>
                  )}

                  {/* SETTINGS inline section removed — now in popup above footer */}

                  <div className="h-4" />
                </div>

                {/* ── Footer: Settings popup + Log out side by side ── */}
                <div className="border-t border-border dark:border-border px-3 py-3 shrink-0 flex items-center gap-1 bg-white dark:bg-card relative"
                  style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>

                  {/* Settings popup — appears above footer, same style as desktop */}
                  {/* With navigation_v2 this menu lives on the bottom bar instead (PhoneSettingsMenu). */}
                  {!navV2 && drawerSettingsOpen && (
                    <>
                      {/* Backdrop */}
                      <div aria-hidden="true" className="fixed inset-0 z-40" onClick={() => setDrawerSettingsOpen(false)} />
                      <div
                        className="absolute bottom-full left-3 right-3 mb-2 z-50 rounded-2xl shadow-2xl border border-border overflow-hidden"
                        style={{ backgroundColor: 'hsl(var(--card))', isolation: 'isolate' }}
                      >
                        <div className="px-3 pt-3 pb-1">
                          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{tr('nav.settings')}</p>
                        </div>

                        {/* Language */}
                        <button onClick={toggleLanguage}
                          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-secondary transition-colors text-sm">
                          <div className="flex items-center gap-2.5 text-muted-foreground">
                            <Languages className="w-4 h-4 shrink-0" /><span>{tr('shell.language')}</span>
                          </div>
                          <span className="text-xs font-semibold text-foreground bg-secondary border border-border rounded-full px-2 py-0.5">
                            {i18n.language === 'am' ? 'አማ' : 'EN'}
                          </span>
                        </button>

                        {/* Theme */}
                        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-secondary transition-colors text-sm">
                          <div className="flex items-center gap-2.5 text-muted-foreground">
                            {mounted && theme === 'dark'
                              ? <Sun className="w-4 h-4 shrink-0 text-primary" />
                              : <Moon className="w-4 h-4 shrink-0" />}
                            <span>{tr('shell.theme')}</span>
                          </div>
                          <span className="text-xs font-semibold text-foreground bg-secondary border border-border rounded-full px-2 py-0.5">
                            {mounted ? (theme === 'dark' ? tr('shell.dark') : tr('shell.light')) : '…'}
                          </span>
                        </button>

                        {hasSignedInUser && <>
                        <div className="mx-3 my-1 border-t border-border/40" />

                        {/* Account Settings */}
                        <Link href="/account" onClick={() => setDrawerSettingsOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground">
                          <Lock className="w-4 h-4 shrink-0" /><span>{tr('shell.accountSettings')}</span>
                        </Link>

                        {/* Analytics */}
                        <Link href="/analytics" onClick={() => setDrawerSettingsOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground">
                          <BarChart3 className="w-4 h-4 shrink-0" /><span>{tr('common.analytics')}</span>
                        </Link>

                        {/* Admin Panel — admin only */}
                        {user?.role === 'admin' && (
                          <Link href="/admin" onClick={() => setDrawerSettingsOpen(false)}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-secondary transition-colors text-sm text-muted-foreground">
                            <ShieldAlert className="w-4 h-4 shrink-0" /><span>{tr('common.adminPanel')}</span>
                          </Link>
                        )}
                        </>}

                        <div className="h-1" />
                      </div>
                    </>
                  )}

                  {!navV2 && <button
                    onClick={() => setDrawerSettingsOpen(v => !v)}
                    aria-expanded={drawerSettingsOpen}
                    className={`flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl transition-colors text-sm font-medium ${drawerSettingsOpen ? 'bg-secondary text-foreground' : 'text-muted-foreground dark:text-muted-foreground hover:bg-secondary dark:hover:bg-secondary hover:text-foreground dark:hover:text-foreground'}`}>
                    <Settings className="w-4 h-4 shrink-0" /><span>{tr('nav.settings')}</span>
                  </button>}
                  {hasSignedInUser ? <button onClick={() => { setDrawerOpen(false); handleLogout(); }}
                    disabled={loggingOut}
                    className={`flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl hover:bg-destructive-subtle dark:hover:bg-destructive/10 hover:text-destructive dark:hover:text-destructive transition-colors text-muted-foreground dark:text-muted-foreground text-sm font-medium ${loggingOut ? 'opacity-60 cursor-not-allowed' : ''}`}>
                    {loggingOut
                      ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      : <LogOut className="w-4 h-4 shrink-0" />}
                    <span>{loggingOut ? tr('shell.signingOut') : tr('shell.logOut')}</span>
                  </button> : authPending ? null : <Link href={`/login?return=${encodeURIComponent(pathname)}`} onClick={() => setDrawerOpen(false)} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"><User className="h-4 w-4" /><span>{tr('shell.signIn')}</span></Link>}
                </div>
              </div>
            </>
          )}

          {/* Home sub-tabs tray — REMOVED as per user request */}

          <nav data-page-guide="mobile-navigation" aria-label={tr('shell.mobileNavigation')} className="md:hidden fixed bottom-0 left-0 right-0 bg-background/98 backdrop-blur-xl border-t border-border z-50"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div className="flex items-center h-16 px-1">

              {/* 1 — More: opens the full drawer menu. With navigation_v2 it also carries
                  the unread-messages count, since Messages left the phone top bar. */}
              <button
                onClick={() => { setDrawerOpen(v => !v); }}
                aria-label={navV2 ? countLabel(tr('nav.more'), messagesBadge.chats, tr('shell.unreadMessages')) : tr('shell.openMenu')}
                aria-expanded={drawerOpen}
                className={`relative flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${drawerOpen ? 'text-primary' : 'text-muted-foreground'}`}
              >
                <Menu className="w-5 h-5" />
                {navV2 && messagesBadge.chats > 0 && (
                  <span aria-hidden className="absolute top-0 right-1/2 translate-x-4 min-w-4 h-4 px-1 bg-destructive text-white text-xs font-bold rounded-full flex items-center justify-center">{badgeText(messagesBadge.chats)}</span>
                )}
                <span className="text-xs font-medium">{tr('nav.more')}</span>
              </button>

              {/* 2 — Businesses: browse the business directory */}
              <Link
                href="/businesses"
                aria-label={tr('nav.businesses')}
                aria-current={isActive('/businesses') ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${isActive('/businesses') ? 'text-primary' : 'text-muted-foreground'}`}
              >
                <Store className={`w-5 h-5 ${isActive('/businesses') ? 'stroke-[2.5]' : ''}`} />
                <span className="text-xs font-medium">{tr('nav.businesses')}</span>
              </Link>

              {/* 3 — Friends: social connections */}
              <Link
                href={hasSignedInUser ? '/friends' : '/login?return=/friends'}
                aria-label={tr('nav.friends')}
                aria-current={isActive('/friends') ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${isActive('/friends') ? 'text-primary' : 'text-muted-foreground'}`}
              >
                <Users className={`w-5 h-5 ${isActive('/friends') ? 'stroke-[2.5]' : ''}`} />
                <span className="text-xs font-medium">{tr('nav.friends')}</span>
              </Link>

              {navV2 ? (
                <>
                  {/* 4 — Marketplace */}
                  <Link
                    href="/marketplace"
                    aria-label={tr('nav.marketplace')}
                    aria-current={isActive('/marketplace') ? 'page' : undefined}
                    className={`flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${isActive('/marketplace') ? 'text-primary' : 'text-muted-foreground'}`}
                  >
                    <ShoppingBag className={`w-5 h-5 ${isActive('/marketplace') ? 'stroke-[2.5]' : ''}`} />
                    <span className="text-xs font-medium">{tr('nav.marketplace')}</span>
                  </Link>

                  {/* 5 — Settings: opens the settings menu; the More drawer's footer keeps only Log out */}
                  <PhoneSettingsMenu
                    signedIn={hasSignedInUser}
                    isAdmin={user?.role === 'admin'}
                    active={isActive('/account') || isActive('/analytics') || isActive('/admin')}
                    mounted={mounted}
                    language={languagePickerOn ? languageShort : (i18n.language === 'am' ? 'አማ' : 'EN')}
                    onLanguage={openLanguage}
                  />
                </>
              ) : (
                <>
                  {/* 4 — Social-Feed: personal content feed (Newspaper icon = posts/articles) */}
                  <button
                    onClick={() => {
                      setHomeFeedMode('personal');
                      router.push('/feed');
                    }}
                    aria-label={tr('shell.socialFeed')}
                    aria-pressed={isActive('/feed') && homeFeedMode === 'personal'}
                    className={`flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${
                      isActive('/feed') && homeFeedMode === 'personal'
                        ? 'text-primary'
                        : 'text-muted-foreground'
                    }`}
                  >
                    <Newspaper className={`w-5 h-5 ${isActive('/feed') && homeFeedMode === 'personal' ? 'stroke-[2.5]' : ''}`} />
                    <span className="text-xs font-medium">{tr('shell.socialFeed')}</span>
                  </button>

                  {/* 5 — Business-Feed: business/commerce feed (Briefcase icon) */}
                  <button
                    onClick={() => {
                      setHomeFeedMode('business');
                      router.push('/feed');
                    }}
                    aria-label={tr('shell.businessFeed')}
                    aria-pressed={isActive('/feed') && homeFeedMode === 'business'}
                    className={`flex flex-col items-center gap-0.5 flex-1 py-1 rounded-xl transition-all ${
                      isActive('/feed') && homeFeedMode === 'business'
                        ? 'text-primary'
                        : 'text-muted-foreground'
                    }`}
                  >
                    <Briefcase className={`w-5 h-5 ${isActive('/feed') && homeFeedMode === 'business' ? 'stroke-[2.5]' : ''}`} />
                    <span className="text-xs font-medium">{tr('shell.businessFeed')}</span>
                  </button>
                </>
              )}
            </div>
          </nav>
        </>
      )}

      {/* Push notification permission banner */}
      <PushPermissionBanner />

      {/* Opened from Settings → Language (sidebar Settings on desktop, bottom-bar Settings on phones). */}
      {languagePickerOn && (
        <LanguagePickerDialog open={languageOpen} onOpenChange={setLanguageOpen} profileLocation={userProfile?.location} />
      )}

    </div>
  );
}
