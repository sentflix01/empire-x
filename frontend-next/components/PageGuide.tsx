'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { fetchFeatureFlag } from '@/lib/useFeatureFlag';
import en from '@/locales/en.json';

type GuideStep = { target: string; title: string; description: string };

// ── Tour ID mapping ────────────────────────────────────────────────────────────
/** Pages where the guide never opens by itself: it would cover the form (F-031). */
// Never opened by itself on these pages: sign-in forms, and the landing page,
// where a covering guide would block "Start free" and the header controls on a
// first visit (owner, 2026-11-14). The "?" launcher still opens it on request.
const NO_AUTO_OPEN = new Set(['LOGIN', 'REGISTER', 'FORGOT', 'RESET', 'LANDING']);
/**
 * Set when someone skips a guide. Guides then stop opening by themselves on
 * every other page (QA audit D-20: the tour covered each new page); the Page
 * guide button still opens any of them on request.
 */
export const GUIDES_AUTO_OFF_KEY = 'nodbusiness_page_guides_auto_off';

/**
 * Already on screen inside a fixed header or bar. Scrolling to it cannot move
 * it: Safari then scrolls the page behind it instead (24 Dec 2026).
 */
function pinnedInView(target: HTMLElement): boolean {
  const box = target.getBoundingClientRect();
  if (box.top < 0 || box.left < 0 || box.bottom > window.innerHeight || box.right > window.innerWidth) return false;
  for (let el: HTMLElement | null = target; el; el = el.parentElement) {
    if (getComputedStyle(el).position === 'fixed') return true;
  }
  return false;
}

function getTourId(pathname: string): string {
  if (pathname === '/landing' || pathname === '/') return 'LANDING';
  if (pathname === '/login') return 'LOGIN';
  if (pathname === '/register') return 'REGISTER';
  if (pathname === '/onboarding') return 'ONBOARD';
  if (pathname === '/forgot-password') return 'FORGOT';
  if (pathname === '/reset-password') return 'RESET';
  if (pathname === '/choose-account') return 'CHOOSE-ACCT';
  if (pathname === '/choose-mode') return 'CHOOSE-MODE';
  if (pathname === '/feed') return 'FEED';
  if (pathname === '/explore') return 'EXPLORE';
  if (pathname === '/search') return 'SEARCH';
  if (pathname === '/marketplace') return 'MARKETPLACE';
  if (pathname.startsWith('/products/create')) return 'PRODUCT-CREATE';
  if (pathname.startsWith('/products/edit')) return 'PRODUCT-EDIT';
  if (pathname === '/products/scan') return 'PRODUCT-SCAN';
  if (pathname.startsWith('/products/')) return 'PRODUCT-DETAIL';
  if (pathname === '/businesses') return 'BUSINESSES';
  if (pathname === '/business') return 'MY-BUSINESS';
  if (pathname === '/business/create') return 'BIZ-CREATE';
  if (pathname === '/business/edit') return 'BIZ-EDIT';
  if (pathname === '/business/inventory') return 'INVENTORY';
  if (pathname === '/business/subscription/return') return 'SUB-RETURN';
  if (pathname.startsWith('/business/subscription/receipt/')) return 'SUB-RECEIPT';
  if (pathname === '/business/subscription') return 'SUBSCRIPTION';
  if (pathname === '/showrooms') return 'SHOWROOMS';
  if (pathname === '/showroom/create') return 'SHOWROOM-CREATE';
  if (pathname === '/showroom/samples') return 'SHOWROOM-SAMPLES';
  if (pathname === '/showroom/templates') return 'SHOWROOM-TEMPLATES';
  if (pathname.startsWith('/showroom/')) return 'SHOWROOM-VIEW';
  if (pathname.startsWith('/showrooms/')) return 'SHOWROOM-VIEW';
  if (pathname === '/profile/edit') return 'PROFILE-EDIT';
  if (pathname === '/profile') return 'PROFILE-OWN';
  if (pathname.startsWith('/profile/')) return 'PROFILE-OTHER';
  if (pathname.startsWith('/p/')) return 'PROFILE-PUBLIC';
  if (pathname === '/messages') return 'MESSAGES';
  if (pathname.startsWith('/messages/')) return 'CHATROOM';
  if (pathname === '/notifications') return 'NOTIFICATIONS';
  if (pathname === '/friends') return 'FRIENDS';
  if (pathname === '/orders/success') return 'ORDER-SUCCESS';
  if (pathname === '/orders/cancel') return 'ORDER-CANCEL';
  if (pathname === '/orders') return 'ORDERS';
  if (pathname.startsWith('/order/')) return 'ORDER-TOKEN';
  if (pathname === '/cart') return 'CART';
  if (pathname === '/wallet') return 'WALLET';
  if (pathname === '/bookmarks') return 'BOOKMARKS';
  if (pathname === '/nearby') return 'NEARBY';
  if (pathname.startsWith('/hashtag/')) return 'HASHTAG';
  if (pathname === '/coupons') return 'COUPONS';
  if (pathname === '/referral') return 'REFERRAL';
  if (pathname === '/scorecard') return 'SCORECARD';
  if (pathname === '/analytics') return 'ANALYTICS';
  if (pathname === '/settings') return 'SETTINGS';
  if (pathname === '/account') return 'ACCOUNT';
  if (pathname === '/privacy') return 'PRIVACY';
  if (pathname === '/admin/devops') return 'DEVOPS';
  if (pathname === '/admin') return 'ADMIN';
  return 'GENERIC';
}

// ── Copy strings ────────────────────────────────────────────────────────────
// Tour text lives in locales/<lang>.json under tours.* (translated through the
// language/ workbooks like the rest of the app).

type StepKey = keyof typeof en.tours.steps;
type Translate = (key: string) => string;

// ── buildSteps: all routes ─────────────────────────────────────────────────
function buildSteps(pathname: string, t: Translate, isMobile: boolean): GuideStep[] {
  const make = (key: StepKey, target: string): GuideStep => ({
    target,
    title: t(`tours.steps.${key}.title`),
    description: t(`tours.steps.${key}.description`),
  });
  const tourId = getTourId(pathname);

  switch (tourId) {
    case 'LANDING':
      return [
        make('landingNav',            '[data-page-guide="landing-nav"]'),
        make('landingPreferences',    '[data-page-guide="landing-preferences"]'),
        make('landingRegister',       '[data-page-guide="landing-register"]'),
        make('landingSignin',         '[data-page-guide="landing-signin"]'),
        make('landingActions',        '[data-page-guide="landing-actions"]'),
        make('landingDemo',           '[data-page-guide="landing-demo-btn"]'),
        make('landingGuest',          '[data-page-guide="landing-guest"]'),
        make('landingStats',          '[data-page-guide="landing-stats"]'),
        make('landingModules',        '[data-page-guide="landing-modules"]'),
        make('landingCta',            '[data-page-guide="landing-cta-section"]'),
      ];
    case 'REGISTER':
      return [
        make('registerPage',     '[data-page-guide="register-page"]'),
        make('registerGoogle',   '[data-page-guide="register-google"]'),
        make('registerEmail',    '[data-page-guide="register-email"]'),
        make('registerPassword', '[data-page-guide="register-password"]'),
        make('registerConfirm',  '[data-page-guide="register-confirm"]'),
        make('registerTerms',    '[data-page-guide="register-terms"]'),
        make('registerSubmit',   '[data-page-guide="register-submit"]'),
        make('registerOtp',      '[data-page-guide="register-otp"]'),
        make('registerResend',   '[data-page-guide="register-resend"]'),
      ];
    case 'LOGIN':
      return [
        make('loginGoogle',       '[data-page-guide="login-google"]'),
        make('loginEmail',        '[data-page-guide="login-email"]'),
        make('loginPassword',     '[data-page-guide="login-password"]'),
        make('loginForgot',       '[data-page-guide="login-forgot"]'),
        make('loginSubmit',       '[data-page-guide="login-submit"]'),
        make('loginRegisterLink', '[data-page-guide="login-register-link"]'),
      ];
    case 'ONBOARD':
      return [
        make('onboardWelcome',  '[data-page-guide="onboard-welcome"]'),
        make('onboardName',     '[data-page-guide="onboard-name"]'),
        make('onboardType',     '[data-page-guide="onboard-type"]'),
        make('onboardContinue', '[data-page-guide="onboard-continue"]'),
      ];
    case 'FEED':
      return [
        make('header',          '[data-page-guide="app-header"]'),
        make('feedModeTabs',    '[data-page-guide="feed-mode-tabs"]'),
        make('feedBanner',      '[data-page-guide="feed-banner"]'),
        make('feedContent',     '[data-page-guide="feed-content"]'),
        make('feedFilters',     '[data-page-guide="feed-filters"]'),
        make('feedRefresh',     '[data-page-guide="feed-refresh"]'),
        make('feedPosts',       '[data-page-guide="feed-posts"]'),
        make('feedCreatePost',  '[data-page-guide="feed-create-post"]'),
        make('feedEnd',         '[data-page-guide="app-header"]'),
      ];
    case 'EXPLORE':
      return [
        make('exploreHeader',     '[data-page-guide="explore-header"]'),
        make('exploreFeatured',   '[data-page-guide="explore-featured"]'),
        make('exploreTrending',   '[data-page-guide="explore-trending"]'),
        make('exploreCategories', '[data-page-guide="explore-categories"]'),
        make('exploreEnd',        '[data-page-guide="explore-header"]'),
      ];
    case 'SEARCH':
      return [
        make('searchInput',   '[data-page-guide="search-input"]'),
        make('searchTabs',    '[data-page-guide="search-tabs"]'),
        make('searchResults', '[data-page-guide="search-results"]'),
        make('searchEmpty',   '[data-page-guide="search-empty"]'),
      ];
    case 'MARKETPLACE':
      return [
        make('marketplaceHeading',    '[data-page-guide="marketplace-heading"]'),
        make('marketplaceSearch',     '[data-page-guide="marketplace-search"]'),
        make('marketplaceCategories', '[data-page-guide="marketplace-categories"]'),
        make('marketplaceProducts',   '[data-page-guide="marketplace-products"]'),
        make('marketplaceEnd',        '[data-page-guide="marketplace-products"]'),
      ];
    case 'PRODUCT-DETAIL':
      return [
        make('productImages',   '[data-page-guide="product-images"]'),
        make('productTitle',    '[data-page-guide="product-title"]'),
        make('productCategory', '[data-page-guide="product-category"]'),
        make('productAddCart',  '[data-page-guide="product-add-cart"]'),
        make('productBuyNow',   '[data-page-guide="product-buy-now"]'),
        make('productRequest',  '[data-page-guide="product-request"]'),
        make('productSeller',   '[data-page-guide="product-seller"]'),
        make('productEnd',      '[data-page-guide="product-add-cart"]'),
      ];
    case 'PRODUCT-CREATE':
    case 'PRODUCT-EDIT':
      return [
        make('productCreateTitle',    '[data-page-guide="product-create-title"]'),
        make('productCreateDesc',     '[data-page-guide="product-create-desc"]'),
        make('productCreateCategory', '[data-page-guide="product-create-category"]'),
        make('productCreateImages',   '[data-page-guide="product-create-images"]'),
        make('productCreatePrice',    '[data-page-guide="product-create-price"]'),
        make('productCreateStock',    '[data-page-guide="product-create-stock"]'),
        make('productCreatePublish',  '[data-page-guide="product-create-publish"]'),
        make('productCreateEnd',      '[data-page-guide="product-create-title"]'),
      ];
    case 'PRODUCT-SCAN':
      return [
        make('scanViewfinder', '[data-page-guide="scan-viewfinder"]'),
        make('scanTorch',      '[data-page-guide="scan-torch"]'),
        make('scanResult',     '[data-page-guide="scan-result"]'),
      ];
    case 'CART':
      return [
        make('cartItems',    '[data-page-guide="cart-items"]'),
        make('cartQuantity', '[data-page-guide="cart-quantity"]'),
        make('cartRemove',   '[data-page-guide="cart-remove"]'),
        make('cartSummary',  '[data-page-guide="cart-summary"]'),
        make('cartCheckout', '[data-page-guide="cart-checkout"]'),
        make('cartEnd',      '[data-page-guide="cart-items"]'),
      ];
    case 'ORDERS':
      return [
        make('ordersHeader',          '[data-page-guide="orders-header"]'),
        make('ordersTabs',            '[data-page-guide="orders-tabs"]'),
        make('ordersList',            '[data-page-guide="orders-list"]'),
        make('ordersStatusBadge',     '[data-page-guide="orders-status-badge"]'),
        make('ordersDetailExpand',    '[data-page-guide="orders-detail-expand"]'),
        make('ordersInvoiceBtn',      '[data-page-guide="orders-invoice-btn"]'),
        make('ordersReturnBtn',       '[data-page-guide="orders-return-btn"]'),
        make('ordersSellerActions',   '[data-page-guide="orders-seller-actions"]'),
        make('ordersDeliveryTimeline','[data-page-guide="orders-delivery-timeline"]'),
        make('ordersEnd',             '[data-page-guide="orders-header"]'),
      ];
    case 'WALLET':
      return [
        make('walletBalance',      '[data-page-guide="wallet-balance"]'),
        make('walletCurrency',     '[data-page-guide="wallet-currency"]'),
        make('walletTransactions', '[data-page-guide="wallet-transactions"]'),
        make('walletFilter',       '[data-page-guide="wallet-filter"]'),
        make('walletTopup',        '[data-page-guide="wallet-topup"]'),
        make('walletPayout',       '[data-page-guide="wallet-payout"]'),
        make('walletEnd',          '[data-page-guide="wallet-balance"]'),
      ];
    case 'MESSAGES':
      return [
        make('messagesHeader', '[data-page-guide="messages-header"]'),
        make('messagesList',   '[data-page-guide="messages-list"]'),
        make('messagesSearch', '[data-page-guide="messages-search"]'),
        make('messagesNew',    '[data-page-guide="messages-new"]'),
        make('messagesEnd',    '[data-page-guide="messages-header"]'),
      ];
    case 'CHATROOM':
      return [
        make('chatHeader',      '[data-page-guide="chat-header"]'),
        make('chatMessages',    '[data-page-guide="chat-messages"]'),
        make('chatInput',       '[data-page-guide="chat-input"]'),
        make('chatAttachments', '[data-page-guide="chat-attachments"]'),
        make('chatEnd',         '[data-page-guide="chat-header"]'),
      ];
    case 'NOTIFICATIONS':
      return [
        make('notifHeader',  '[data-page-guide="notif-header"]'),
        make('notifList',    '[data-page-guide="notif-list"]'),
        make('notifUnread',  '[data-page-guide="notif-unread"]'),
        make('notifMarkAll', '[data-page-guide="notif-mark-all"]'),
        make('notifEnd',     '[data-page-guide="notif-header"]'),
      ];
    case 'FRIENDS':
      return [
        make('friendsHeader',      '[data-page-guide="friends-header"]'),
        make('friendsTabs',        '[data-page-guide="friends-tabs"]'),
        make('friendsSuggestions', '[data-page-guide="friends-suggestions"]'),
        make('friendsFollowBtn',   '[data-page-guide="friends-follow-btn"]'),
        make('friendsEnd',         '[data-page-guide="friends-header"]'),
      ];
    case 'BOOKMARKS':
      return [
        make('bookmarksHeader', '[data-page-guide="bookmarks-header"]'),
        make('bookmarksTabs',   '[data-page-guide="bookmarks-tabs"]'),
        make('bookmarksList',   '[data-page-guide="bookmarks-list"]'),
        make('bookmarksEnd',    '[data-page-guide="bookmarks-header"]'),
      ];
    case 'NEARBY':
      return [
        make('nearbyMap',     '[data-page-guide="nearby-map"]'),
        make('nearbyLocate',  '[data-page-guide="nearby-locate"]'),
        make('nearbyFilters', '[data-page-guide="nearby-filters"]'),
        make('nearbyMarker',  '[data-page-guide="nearby-marker"]'),
        make('nearbyEnd',     '[data-page-guide="nearby-map"]'),
      ];
    case 'HASHTAG':
      return [
        make('hashtagHeader',    '[data-page-guide="hashtag-header"]'),
        make('hashtagFollowBtn', '[data-page-guide="hashtag-follow-btn"]'),
        make('hashtagPosts',     '[data-page-guide="hashtag-posts"]'),
      ];
    case 'PROFILE-OWN':
      return [
        make('profileHeader',        '[data-page-guide="profile-header"]'),
        make('profileAvatar',        '[data-page-guide="profile-avatar"]'),
        make('profileVerified',      '[data-page-guide="profile-verified"]'),
        make('profileViewToggle',    '[data-page-guide="profile-view-toggle"]'),
        make('profilePersonalTab',   '[data-page-guide="profile-personal-tab"]'),
        make('profileBusinessTab',   '[data-page-guide="profile-business-tab"]'),
        make('profileEditBtn',       '[data-page-guide="profile-edit-btn"]'),
        make('profileCreateShowroom','[data-page-guide="profile-create-showroom"]'),
        make('profileEnd',           '[data-page-guide="profile-header"]'),
      ];
    case 'PROFILE-OTHER':
    case 'PROFILE-PUBLIC':
      return [
        make('profileHeader',     '[data-page-guide="profile-header"]'),
        make('profileViewToggle', '[data-page-guide="profile-view-toggle"]'),
      ];
    case 'PROFILE-EDIT':
      return [
        make('profileEditAvatar',   '[data-page-guide="profile-edit-avatar"]'),
        make('profileEditCover',    '[data-page-guide="profile-edit-cover"]'),
        make('profileEditName',     '[data-page-guide="profile-edit-name"]'),
        make('profileEditBio',      '[data-page-guide="profile-edit-bio"]'),
        make('profileEditLocation', '[data-page-guide="profile-edit-location"]'),
        make('profileEditTicker',   '[data-page-guide="profile-edit-ticker"]'),
        make('profileEditEnd',      '[data-page-guide="profile-edit-avatar"]'),
      ];
    case 'SHOWROOMS':
      return [
        make('showroomsHeader', '[data-page-guide="showrooms-header"]'),
        make('showroomsSearch', '[data-page-guide="showrooms-search"]'),
        make('showroomsGrid',   '[data-page-guide="showrooms-grid"]'),
        make('showroomsEnd',    '[data-page-guide="showrooms-grid"]'),
      ];
    case 'SHOWROOM-VIEW':
      return [
        make('showroomHero',     '[data-page-guide="showroom-hero"]'),
        make('showroomSections', '[data-page-guide="showroom-sections"]'),
        make('showroomProducts', '[data-page-guide="showroom-products"]'),
        make('showroomContact',  '[data-page-guide="showroom-contact"]'),
        make('showroomViewEnd',  '[data-page-guide="showroom-hero"]'),
      ];
    case 'SHOWROOM-CREATE':
    case 'SHOWROOM-SAMPLES':
    case 'SHOWROOM-TEMPLATES':
      return [
        make('showroomCreateName',    '[data-page-guide="showroom-create-name"]'),
        make('showroomCreateCategory','[data-page-guide="showroom-create-category"]'),
        make('showroomTemplates',     '[data-page-guide="showroom-templates"]'),
        make('showroomBuilder',       '[data-page-guide="showroom-builder"]'),
        make('showroomSectionEditor', '[data-page-guide="showroom-section-editor"]'),
        make('showroomPreview',       '[data-page-guide="showroom-preview"]'),
        make('showroomPublish',       '[data-page-guide="showroom-publish"]'),
        make('showroomCreateEnd',     '[data-page-guide="showroom-publish"]'),
      ];
    case 'BIZ-CREATE':
    case 'BIZ-EDIT':
      return [
        make('bizCreateName',        '[data-page-guide="biz-create-name"]'),
        make('bizCreateCategory',    '[data-page-guide="biz-create-category"]'),
        make('bizCreateDescription', '[data-page-guide="biz-create-description"]'),
        make('bizCreateLogo',        '[data-page-guide="biz-create-logo"]'),
        make('bizCreateColor',       '[data-page-guide="biz-create-color"]'),
        make('bizCreateSubmit',      '[data-page-guide="biz-create-submit"]'),
        make('bizCreateEnd',         '[data-page-guide="biz-create-name"]'),
      ];
    case 'INVENTORY':
      return [
        make('inventoryHeader',      '[data-page-guide="inventory-header"]'),
        make('inventoryAddBtn',      '[data-page-guide="inventory-add-btn"]'),
        make('inventorySearch',      '[data-page-guide="inventory-search"]'),
        make('inventoryFilters',     '[data-page-guide="inventory-filters"]'),
        make('inventoryProductCard', '[data-page-guide="inventory-product-card"]'),
        make('inventoryBulkActions', '[data-page-guide="inventory-bulk-actions"]'),
        make('inventoryEnd',         '[data-page-guide="inventory-header"]'),
      ];
    case 'SUBSCRIPTION':
      return [
        make('subHeader',   '[data-page-guide="sub-header"]'),
        make('subFeatures', '[data-page-guide="sub-features"]'),
        make('subPlans',    '[data-page-guide="sub-plans"]'),
        make('subCheckout', '[data-page-guide="sub-checkout-btn"]'),
        make('subEnd',      '[data-page-guide="sub-header"]'),
      ];
    case 'REFERRAL':
      return [
        make('referralCode',  '[data-page-guide="referral-code"]'),
        make('referralCopy',  '[data-page-guide="referral-copy"]'),
        make('referralStats', '[data-page-guide="referral-stats"]'),
        make('referralShare', '[data-page-guide="referral-share"]'),
      ];
    case 'SCORECARD':
      return [
        make('scorecardScore',      '[data-page-guide="scorecard-score"]'),
        make('scorecardStreak',     '[data-page-guide="scorecard-streak"]'),
        make('scorecardBadges',     '[data-page-guide="scorecard-badges"]'),
        make('scorecardMilestones', '[data-page-guide="scorecard-milestones"]'),
        make('scorecardEnd',        '[data-page-guide="scorecard-score"]'),
      ];
    case 'COUPONS':
      return [
        make('couponsHeader',   '[data-page-guide="coupons-header"]'),
        make('couponsList',     '[data-page-guide="coupons-list"]'),
        make('couponsCreateBtn','[data-page-guide="coupons-create-btn"]'),
        make('couponsUsage',    '[data-page-guide="coupons-usage"]'),
      ];
    case 'MY-BUSINESS':
      return [
        make('myBusinessSummary', '[data-page-guide="my-business-summary"]'),
        make('myBusinessWaiting', '[data-page-guide="my-business-waiting"]'),
        make('myBusinessTools',   '[data-page-guide="my-business-tools"]'),
      ];
    case 'ANALYTICS':
      return [
        make('analyticsHeader',   '[data-page-guide="analytics-header"]'),
        make('analyticsTiles',    '[data-page-guide="analytics-tiles"]'),
        make('analyticsChart',    '[data-page-guide="analytics-chart"]'),
        make('analyticsTopPosts', '[data-page-guide="analytics-top-posts"]'),
        make('analyticsEnd',      '[data-page-guide="analytics-header"]'),
      ];
    case 'SETTINGS':
    case 'ACCOUNT':
      return [
        make('settingsHeader',        '[data-page-guide="settings-header"]'),
        make('settingsEmail',         '[data-page-guide="settings-email"]'),
        make('settingsPassword',      '[data-page-guide="settings-password"]'),
        make('settingsLanguage',      '[data-page-guide="settings-language"]'),
        make('settingsTheme',         '[data-page-guide="settings-theme"]'),
        make('settingsNotifications', '[data-page-guide="settings-notifications"]'),
        make('settingsDanger',        '[data-page-guide="settings-danger"]'),
        make('settingsEnd',           '[data-page-guide="settings-header"]'),
      ];
    case 'PRIVACY':
      return [
        make('privacyHeader',     '[data-page-guide="privacy-header"]'),
        make('privacyVisibility', '[data-page-guide="privacy-visibility"]'),
        make('privacyBlocked',    '[data-page-guide="privacy-blocked"]'),
        make('privacyExport',     '[data-page-guide="privacy-export"]'),
        make('privacyEnd',        '[data-page-guide="privacy-header"]'),
      ];
    case 'ADMIN':
      return [
        make('adminHeader',     '[data-page-guide="admin-header"]'),
        make('adminStats',      '[data-page-guide="admin-stats"]'),
        make('adminUsers',      '[data-page-guide="admin-users"]'),
        make('adminFlags',      '[data-page-guide="admin-flags"]'),
        make('adminModeration', '[data-page-guide="admin-moderation"]'),
      ];
    case 'DEVOPS':
      return [
        make('devopsHeader', '[data-page-guide="devops-header"]'),
        make('devopsErrors', '[data-page-guide="devops-errors"]'),
        make('devopsHealth', '[data-page-guide="devops-health"]'),
      ];
    default:
      return [
        make('header',      '[data-page-guide="app-header"]'),
        make(isMobile ? 'mobileNavigation' : 'navigation',
          `[data-page-guide="${isMobile ? 'mobile-navigation' : 'desktop-navigation'}"]`),
        make('generic', '[data-page-guide="main-content"]'),
      ];
  }
}

// ── PageGuide component ────────────────────────────────────────────────────
export default function PageGuide() {
  const pathname = usePathname() || '/';
  const { t } = useTranslation();
  const words = { launcher: t('tours.launcher'), next: t('tours.next'), back: t('tours.back'), skip: t('tours.skip'), done: t('tours.done') };
  const [isMobile, setIsMobile] = useState(false);
  const steps = useMemo(() => buildSteps(pathname, t, isMobile), [pathname, t, isMobile]);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  // null until the first step is measured: the card stays transparent rather
  // than appearing at the top and jumping into place (layout shift).
  const [card, setCard] = useState<{ top: number; left: number } | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);

  // Per-tour storage keys
  const tourId = useMemo(() => getTourId(pathname), [pathname]);
  const tourKey = `nodbusiness-tour-${tourId}-done`;
  const legacyKey = 'nodbusiness-page-guide-seen';

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    setMounted(true);
    let active = true;
    void fetchFeatureFlag('page-guided-tours').then((enabledForUser) => {
      // The flag only decides whether the guide opens by itself; the launcher
      // always works (F-031, default off). Never open over a sign-in form.
      if (!active || enabledForUser !== true) return;
      if (NO_AUTO_OPEN.has(tourId)) return;
      try {
        // Backwards compat: treat legacy key as done for LANDING and FEED
        const legacyDone = (tourId === 'LANDING' || tourId === 'FEED') &&
          localStorage.getItem(legacyKey) === 'true';
        if (localStorage.getItem(GUIDES_AUTO_OFF_KEY) === 'true') return;
        if (!localStorage.getItem(tourKey) && !legacyDone) setOpen(true);
      } catch { setOpen(true); }
    }).catch(() => {});
    return () => { active = false; };
   
  }, [tourKey, tourId]);

  // Listen for open requests dispatched by the floating Page guide launcher button
  useEffect(() => {
    const handler = () => { setIndex(0); setOpen(true); };
    window.addEventListener('nodbusiness:open-page-guide', handler);
    return () => window.removeEventListener('nodbusiness:open-page-guide', handler);
  }, []);

  const current = steps[index];

  // Clear any pending retry when step or open state changes
  useEffect(() => {
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    retryCountRef.current = 0;
  }, [index, open]);

  const advance = useCallback(() => {
    setIndex(prev => {
      if (prev >= steps.length - 1) return prev; // handled by close()
      return prev + 1;
    });
  }, [steps.length]);

  const updatePosition = useCallback((scrollTarget = false) => {
    if (!open || !current) return;
    let target = document.querySelector(current.target);

    // Special handling for main-content pointing at its first meaningful child
    if (target instanceof HTMLElement && target.dataset.pageGuide === 'main-content') {
      target = target.querySelector('h1') ?? target.querySelector('button, a, input') ?? target;
    }
    if (target instanceof HTMLElement && target.dataset.pageGuide === 'marketplace-products' && target.getBoundingClientRect().height > 300) {
      target = target.firstElementChild instanceof HTMLElement ? target.firstElementChild : target;
    }

    if (!(target instanceof HTMLElement)) {
      // Wait-for-element retry: poll every 100ms up to 2000ms (20 retries)
      if (retryCountRef.current < 20) {
        retryCountRef.current += 1;
        retryRef.current = setTimeout(() => updatePosition(scrollTarget), 100);
      } else {
        console.warn('PageGuide: target not found', current.target);
        // Gracefully skip to next step
        if (index < steps.length - 1) {
          advance();
        } else {
          setRect(null);
          // No target to anchor to: show the card near the top, centred.
          setCard((prev) => prev ?? { top: 72, left: Math.max(16, (window.innerWidth - Math.min(360, window.innerWidth - 32)) / 2) });
        }
      }
      return;
    }

    if (scrollTarget && !pinnedInView(target)) target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });

    requestAnimationFrame(() => {
      const bounds = target.getBoundingClientRect();
      setRect(bounds);
      const width = Math.min(360, window.innerWidth - 32);
      const left = Math.max(16, Math.min(bounds.left + bounds.width / 2 - width / 2, window.innerWidth - width - 16));
      const below = bounds.bottom + 18;
      const top = below + 210 < window.innerHeight ? below : Math.max(16, bounds.top - 230);
      setCard({ top: Math.min(top, window.innerHeight - 220), left });
    });
  }, [current, open, index, steps.length, advance]);

  useEffect(() => { setIndex(0); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    updatePosition(true);
    const measure = () => updatePosition(false);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      // Stop the wait-for-element retries too: they would otherwise keep
      // polling for a target after the guide closed or the page changed.
      if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    };
  }, [open, updatePosition]);

  const close = useCallback(() => {
    setOpen(false);
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    try { localStorage.setItem(tourKey, 'true'); } catch { /* storage disabled */ }
    // Focus goes back to the launcher without scrolling: the hidden launcher sits at the end of the page, and Safari
    // scrolls a focused element into view, which jumped the visitor to the footer on closing.
    launcherRef.current?.focus({ preventScroll: true });
  }, [tourKey]);

  /** Skip: close this guide and stop guides opening by themselves elsewhere. */
  const skip = useCallback(() => {
    try { localStorage.setItem(GUIDES_AUTO_OFF_KEY, 'true'); } catch { /* storage disabled */ }
    close();
  }, [close]);

  const advanceStep = () => {
    if (index >= steps.length - 1) { close(); return; }
    setIndex(value => value + 1);
  };

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const buttons = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])'));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  // Broadcast enabled state so the floating launcher button knows whether to render
  useEffect(() => {
    // The launcher shows whenever the guide is mounted, whatever the auto-open flag says.
    try { localStorage.setItem('nodbusiness_page_guide_enabled', String(mounted)); } catch {}
    window.dispatchEvent(new CustomEvent('nodbusiness:page-guide-enabled', { detail: { enabled: mounted } }));
  }, [mounted]);

  if (!mounted) return (
    /* Render the accessible launcher even before mount so tests and
       screen readers can find it immediately after the component tree
       is inserted — before the useEffect that sets mounted=true runs. */
    <button
      ref={launcherRef}
      type="button"
      onClick={() => { setIndex(0); setOpen(true); }}
      className="sr-only"
      aria-label={words.launcher}
    />
  );

  return <>
    {/* Visually hidden launcher — kept for accessibility and tests.
        The visible launcher is the floating button in AiAssistant.tsx. */}
    <button
      ref={launcherRef}
      type="button"
      onClick={() => { setIndex(0); setOpen(true); }}
      className="sr-only"
      aria-label={words.launcher}
    />

    {open && mounted && createPortal(
      <div className="fixed inset-0 z-guide" aria-label="Page guide">
        {/* Clicking the dimmed backdrop closes the guide, so it can never trap the page. */}
        <svg data-testid="page-guide-backdrop" className="absolute inset-0 h-full w-full" aria-hidden="true" onClick={event => { event.preventDefault(); close(); }}>
          <defs>
            <mask id="page-guide-mask">
              <rect width="100%" height="100%" fill="white" />
              {rect && (
                <rect
                  x={Math.max(0, rect.left - 8)}
                  y={Math.max(0, rect.top - 8)}
                  width={Math.min(window.innerWidth, rect.width + 16)}
                  height={Math.min(window.innerHeight, rect.height + 16)}
                  rx="14"
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="rgba(3, 7, 18, 0.72)" mask="url(#page-guide-mask)" />
        </svg>

        {rect && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-2xl border-2 border-primary shadow-[0_0_0_2px_rgba(255,255,255,0.85)]"
            style={{ left: rect.left - 8, top: rect.top - 8, width: rect.width + 16, height: rect.height + 16 }}
          />
        )}

        <section
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="page-guide-title"
          aria-describedby="page-guide-description"
          className="fixed z-guide-card max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-2rem)] max-w-[22.5rem] overflow-y-auto rounded-2xl border border-border bg-background p-4 text-foreground shadow-2xl sm:p-5"
          style={card ? { top: card.top, left: card.left } : { top: 0, left: 0, opacity: 0, pointerEvents: 'none' }}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold text-primary">{index + 1} / {steps.length}</p>
              <h2 id="page-guide-title" className="text-base font-bold leading-snug">{current?.title}</h2>
            </div>
            <button
              type="button"
              onClick={skip}
              className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={words.skip}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p id="page-guide-description" aria-live="polite" className="text-sm leading-relaxed text-muted-foreground">
            {current?.description}
          </p>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={skip}
              className="min-h-11 px-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
            >
              {words.skip}
            </button>
            <div className="flex items-center gap-2">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => setIndex(value => value - 1)}
                  className="min-h-11 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-secondary"
                >
                  {words.back}
                </button>
              )}
              <button
                type="button"
                onClick={advanceStep}
                className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                {index === steps.length - 1 ? words.done : words.next}
              </button>
            </div>
          </div>
        </section>
      </div>,
      document.body
    )}
  </>;
}
