'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { fetchFeatureFlag } from '@/lib/useFeatureFlag';
import en from '@/locales/en.json';

type GuideStep = { key: string; target: string; title: string; description: string };

// ── Tour ID mapping ────────────────────────────────────────────────────────────
/** Pages where the guide never opens by itself: it would cover the form (F-031). */
// Never opened by itself on these pages: sign-in forms, and the landing page,
// where a covering guide would block "Start free" and the header controls on a
// first visit (owner, 2026-11-14). The "?" launcher still opens it on request.
// Nor on a business's own website, where a visitor came for the business, in the
// Studio, which has hints of its own, or on pages people open to read one thing.
const NO_AUTO_OPEN = new Set(['LOGIN', 'REGISTER', 'FORGOT', 'RESET', 'LANDING', 'CHOOSE-ACCT',
  'SHOWROOM-VIEW', 'SHOWROOM-CREATE', 'SHOWROOM-SAMPLES', 'SHOWROOM-TEMPLATES',
  'TRACK', 'RULES', 'RULE', 'APPEAL', 'AGREEMENT', 'OFFLINE', 'ORDER-TOKEN', 'SUB-RETURN', 'SUB-RECEIPT', 'GUIDELINES', 'ORDER-SUCCESS', 'ORDER-CANCEL']);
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

export function getTourId(pathname: string): string {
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
  if (/^\/messages\/[^/]+\/members$/.test(pathname)) return 'MEMBERS';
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
  if (pathname === '/business/website') return 'BIZ-WEBSITE';
  if (pathname === '/business/rooms') return 'BIZ-ROOMS';
  if (pathname === '/business/classes') return 'BIZ-CLASSES';
  if (pathname === '/business/tours') return 'BIZ-TOURS';
  if (pathname === '/business/deliveries') return 'BIZ-DELIVERIES';
  if (pathname === '/account/standing') return 'STANDING';
  if (pathname === '/track' || pathname.startsWith('/track/')) return 'TRACK';
  if (pathname === '/guide') return 'RULES';
  if (pathname.startsWith('/guide/')) return 'RULE';
  if (pathname === '/appeal') return 'APPEAL';
  if (pathname === '/service-agreement') return 'AGREEMENT';
  if (pathname === '/offline') return 'OFFLINE';
  if (pathname === '/community-guidelines') return 'GUIDELINES';
  return 'GENERIC';
}

// ── Copy strings ────────────────────────────────────────────────────────────
// Tour text lives in locales/<lang>.json under tours.* (translated through the
// language/ workbooks like the rest of the app).

type StepKey = keyof typeof en.tours.steps;
type Translate = (key: string) => string;

// ── buildSteps: all routes ─────────────────────────────────────────────────
const stepMaker = (t: Translate): MakeStep => (key, target) => ({
  key,
  target,
  title: t(`tours.steps.${key}.title`),
  description: t(`tours.steps.${key}.description`),
});

function buildSteps(pathname: string, t: Translate, isMobile: boolean): GuideStep[] {
  const make = stepMaker(t);
  const tourId = getTourId(pathname);
  // Every page that needs a business shows this to someone without one (OwnerPage).
  const startBusiness = () => [
        make('startBusinessHeading', '[data-page-guide="start-business-heading"]'),
        make('startBusinessSteps', '[data-page-guide="start-business-steps"]'),
        make('startBusinessButton', '[data-page-guide="start-business-button"]'),
  ];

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
        make('landingCta',            '[data-page-guide="landing-cta-section"]'),
      ];
    case 'REGISTER':
      return [
        make('registerPage',     '[data-page-guide="auth-heading"]'),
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
        make('exploreHeader', '[data-page-guide="explore-trending"]'),
        make('exploreHashtags', '[data-page-guide="explore-hashtags"]'),
        make('explorePosts', '[data-page-guide="explore-posts"]'),
        make('exploreProducts', '[data-page-guide="explore-products"]'),
        make('exploreWebsites', '[data-page-guide="explore-websites"]'),
        make('explorePeople', '[data-page-guide="explore-people"]'),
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
        make('productImages', '[data-page-guide="product-images"]'),
        make('productTitle', '[data-page-guide="product-title"]'),
        make('productStock', '[data-page-guide="product-stock"]'),
        make('productSeller', '[data-page-guide="product-seller"]'),
        make('productMessage', '[data-page-guide="product-message"]'),
        make('productBuyNow', '[data-page-guide="product-buy-now"]'),
        make('productAddCart', '[data-page-guide="product-add-cart"]'),
        make('productSave', '[data-page-guide="product-save"]'),
        make('productAlert', '[data-page-guide="product-alert"]'),
        make('productReviews', '[data-page-guide="product-reviews"]'),
        make('productReviewWrite', '[data-page-guide="product-review-write"]'),
      ];
    case 'PRODUCT-CREATE':
    case 'PRODUCT-EDIT':
      return [
        make('productCreateScan', '[data-page-guide="product-create-scan"]'),
        make('productCreateImages', '[data-page-guide="product-create-images"]'),
        make('productCreateTitle', '[data-page-guide="product-create-title"]'),
        make('productCreateDesc', '[data-page-guide="product-create-desc"]'),
        make('productCreatePrice', '[data-page-guide="product-create-price"]'),
        make('productCreateStock', '[data-page-guide="product-create-stock"]'),
        make('productCreateCategory', '[data-page-guide="product-create-category"]'),
        make('productCreateBusiness', '[data-page-guide="product-create-business"]'),
        make('productCreateStatus', '[data-page-guide="product-create-status"]'),
        make(pathname.startsWith('/products/edit') ? 'productEditEnd' : 'productCreateEnd', '[data-page-guide="product-create-publish"]'),
      ];
    case 'PRODUCT-SCAN':
      return [
        ...startBusiness(),
        make('scanViewfinder', '[data-page-guide="scan-viewfinder"]'),
        make('scanTorch', '[data-page-guide="scan-torch"]'),
        make('scanResult', '[data-page-guide="scan-result"]'),
        make('scanSave', '[data-page-guide="scan-save"]'),
      ];
    case 'CART':
      return [
        make('cartItems', '[data-page-guide="cart-items"]'),
        make('cartBrowse', '[data-page-guide="cart-browse"]'),
        make('cartQuantity', '[data-page-guide="cart-quantity"]'),
        make('cartRemove', '[data-page-guide="cart-remove"]'),
        make('cartCheckout', '[data-page-guide="cart-checkout"]'),
        make('cartCheckoutShop', '[data-page-guide="cart-checkout-shop"]'),
        make('cartSummary', '[data-page-guide="cart-summary"]'),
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
        make('friendsSuggestions', '[data-page-guide="friends-suggestions"]'),
        make('friendsFollowBtn',   '[data-page-guide="friends-follow-btn"]'),
        make('friendsEnd',         '[data-page-guide="friends-header"]'),
      ];
    case 'BOOKMARKS':
      return [
        make('bookmarksHeader', '[data-page-guide="bookmarks-header"]'),
        make('bookmarksTabs', '[data-page-guide="bookmarks-tabs"]'),
        make('bookmarksList', '[data-page-guide="bookmarks-list"]'),
      ];
    case 'NEARBY':
      return [
        make('nearbyLocate', '[data-page-guide="nearby-locate"]'),
        make('nearbyFilters', '[data-page-guide="distance-range"]'),
        make('nearbyMap', '[data-page-guide="nearby-map"]'),
        make('mapFullScreen', '[data-page-guide="map-full-screen"]'),
        make('nearbyList', '[data-page-guide="nearby-list"]'),
      ];
    case 'HASHTAG':
      return [
        make('hashtagHeader', '[data-page-guide="hashtag-header"]'),
        make('hashtagPosts', '[data-page-guide="hashtag-posts"]'),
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
        make('profileSignIn', '[data-page-guide="profile-sign-in"]'),
        make('profileSignInButtons', '[data-page-guide="profile-sign-in-buttons"]'),
        make('profileOtherHeader', '[data-page-guide="profile-header"]'),
        make('profileOtherToggle', '[data-page-guide="profile-view-toggle"]'),
      ];
    case 'PROFILE-EDIT':
      return [
        make('profileEditAvatar',   '[data-page-guide="profile-edit-avatar"]'),
        make('profileEditCover',    '[data-page-guide="profile-edit-cover"]'),
        make('profileEditName',     '[data-page-guide="profile-edit-name"]'),
        make('profileEditBio',      '[data-page-guide="profile-edit-bio"]'),
        make('profileEditLocation', '[data-page-guide="profile-edit-location"]'),
        make('profileEditTicker',   '[data-page-guide="profile-edit-ticker"]'),
        make('profileEditEnd',      '[data-page-guide="profile-edit-save"]'),
      ];
    case 'SHOWROOMS':
      return [
        make('showroomsHeader', '[data-page-guide="showrooms-header"]'),
        make('showroomsCreate', '[data-page-guide="showrooms-create"]'),
        make('showroomsSearch', '[data-page-guide="showrooms-search"]'),
        make('showroomsMine', '[data-page-guide="showrooms-mine"]'),
        make('showroomsCategories', '[data-page-guide="showrooms-categories"]'),
        make('showroomsGrid', '[data-page-guide="showrooms-grid"]'),
      ];
    case 'SHOWROOM-VIEW':
      return [
        make('showroomHero', '[data-page-guide="showroom-hero"]'),
        make('showroomOwner', '[data-page-guide="showroom-owner"]'),
        make('showroomProducts', '[data-page-guide="showroom-products"]'),
        make('showroomContact', '[data-page-guide="showroom-contact"]'),
        make('showroomReviews', '[data-page-guide="showroom-reviews"]'),
      ];
    case 'SHOWROOM-CREATE':
    case 'SHOWROOM-SAMPLES':
    case 'SHOWROOM-TEMPLATES':
      return [
        make('showroomCreateCategory', '[data-page-guide="showroom-create-category"]'),
        make('showroomTemplateSearch', '[data-page-guide="showroom-template-search"]'),
        make('showroomBlank', '[data-page-guide="showroom-blank"]'),
        make('showroomTemplates', '[data-page-guide="showroom-templates"]'),
        make('showroomSampleUse', '[data-page-guide="showroom-sample-use"]'),
        make('showroomCreateName', '[data-page-guide="showroom-create-name"]'),
        make('showroomBuilder', '[data-page-guide="showroom-builder"]'),
        make('showroomSectionEditor', '[data-page-guide="showroom-section-editor"]'),
        make('showroomPreview', '[data-page-guide="showroom-preview"]'),
        make('showroomStyle', '[data-page-guide="showroom-style"]'),
        make('showroomSave', '[data-page-guide="showroom-save"]'),
        make('showroomPublish', '[data-page-guide="showroom-publish"]'),
      ];
    case 'BIZ-CREATE':
    case 'BIZ-EDIT':
      return [
        make('bizCreateLogo', '[data-page-guide="biz-create-logo"]'),
        make('bizCreateCover', '[data-page-guide="biz-create-cover"]'),
        make('bizCreateName', '[data-page-guide="biz-create-name"]'),
        make('bizCreateDescription', '[data-page-guide="biz-create-description"]'),
        make('bizCreateCategory', '[data-page-guide="biz-create-category"]'),
        make('bizCreateContact', '[data-page-guide="biz-create-contact"]'),
        make('bizCreatePublic', '[data-page-guide="biz-create-public"]'),
        make('bizCreateColor', '[data-page-guide="biz-create-color"]'),
        make(pathname === '/business/edit' ? 'bizEditEnd' : 'bizCreateEnd', '[data-page-guide="biz-create-submit"]'),
        make('bizEditPay', '[data-page-guide="biz-edit-pay"]'),
        make('bizEditDelivery', '[data-page-guide="biz-edit-delivery"]'),
        make('bizEditBooking', '[data-page-guide="biz-edit-booking"]'),
        make('bizEditBookingHours', '[data-page-guide="biz-edit-booking-hours"]'),
        make('bizEditStaff', '[data-page-guide="biz-edit-staff"]'),
        make('bizEditGifts', '[data-page-guide="biz-edit-gifts"]'),
        make('bizEditUseCode', '[data-page-guide="biz-edit-use-code"]'),
        make('bizEditDelete', '[data-page-guide="biz-edit-delete"]'),
      ];
    case 'INVENTORY':
      return [
        ...startBusiness(),
        make('inventoryHeader', '[data-page-guide="inventory-header"]'),
        make('inventoryAddBtn', '[data-page-guide="inventory-add-btn"]'),
        make('inventoryScan', '[data-page-guide="inventory-scan"]'),
        make('inventoryImport', '[data-page-guide="inventory-import"]'),
        make('inventoryTiles', '[data-page-guide="inventory-tiles"]'),
        make('inventorySearch', '[data-page-guide="inventory-search"]'),
        make('inventoryProductCard', '[data-page-guide="inventory-product-card"]'),
      ];
    case 'SUBSCRIPTION':
      return [
        ...startBusiness(),
        make('subHeader', '[data-page-guide="sub-header"]'),
        make('needBusiness', '[data-page-guide="needs-business"]'),
        make('subBusiness', '[data-page-guide="sub-business"]'),
        make('subCurrent', '[data-page-guide="sub-current"]'),
        make('subUsage', '[data-page-guide="sub-usage"]'),
        make('subCancel', '[data-page-guide="sub-cancel"]'),
        make('subPlans', '[data-page-guide="sub-plans"]'),
        make('subCurrency', '[data-page-guide="sub-currency"]'),
        make('subCheckout', '[data-page-guide="sub-checkout-btn"]'),
        make('subFeatures', '[data-page-guide="sub-features"]'),
        make('subHistory', '[data-page-guide="sub-history"]'),
      ];
    case 'REFERRAL':
      return [
        make('referralStats', '[data-page-guide="referral-stats"]'),
        make('referralCode', '[data-page-guide="referral-code"]'),
        make('referralCopy', '[data-page-guide="referral-copy"]'),
        make('referralShare', '[data-page-guide="referral-share"]'),
        make('referralApply', '[data-page-guide="referral-apply"]'),
      ];
    case 'SCORECARD':
      return [
        make('scorecardScore', '[data-page-guide="scorecard-score"]'),
        make('scorecardSignals', '[data-page-guide="scorecard-signals"]'),
        make('scorecardDimensions', '[data-page-guide="scorecard-dimensions"]'),
        make('scorecardRefresh', '[data-page-guide="scorecard-refresh"]'),
      ];
    case 'COUPONS':
      return [
        ...startBusiness(),
        make('couponsHeader', '[data-page-guide="coupons-header"]'),
        make('couponsCreateBtn', '[data-page-guide="coupons-create-btn"]'),
        make('couponsList', '[data-page-guide="coupons-list"]'),
        make('couponsCopy', '[data-page-guide="coupons-copy"]'),
        make('couponsUsage', '[data-page-guide="coupons-usage"]'),
        make('couponsToggle', '[data-page-guide="coupons-toggle"]'),
      ];
    case 'MY-BUSINESS':
      return [
        ...startBusiness(),
        make('myBusinessSummary', '[data-page-guide="my-business-summary"]'),
        make('myBusinessWaiting', '[data-page-guide="my-business-waiting"]'),
        make('myBusinessTools',   '[data-page-guide="my-business-tools"]'),
      ];
    case 'ANALYTICS':
      return [
        ...startBusiness(),
        make('analyticsHeader', '[data-page-guide="analytics-header"]'),
        make('analyticsExport', '[data-page-guide="analytics-export"]'),
        make('analyticsBusiness', '[data-page-guide="analytics-business"]'),
        make('analyticsTiles', '[data-page-guide="analytics-tiles"]'),
        make('analyticsLocked', '[data-page-guide="analytics-locked"]'),
        make('analyticsChart', '[data-page-guide="analytics-chart"]'),
        make('analyticsProducts', '[data-page-guide="analytics-products"]'),
        make('analyticsOrders', '[data-page-guide="analytics-orders"]'),
      ];
    case 'SETTINGS':
    case 'ACCOUNT':
      return [
        make('settingsHeader', '[data-page-guide="settings-header"]'),
        make('settingsEdit', '[data-page-guide="settings-edit"]'),
        make('settingsEmail', '[data-page-guide="settings-email"]'),
        make('settingsPassword', '[data-page-guide="settings-password"]'),
        make('settingsTwoFactor', '[data-page-guide="settings-two-factor"]'),
        make('settingsNotifications', '[data-page-guide="settings-notifications"]'),
      ];
    case 'PRIVACY':
      return [
        make('privacyHeader', '[data-page-guide="privacy-header"]'),
        make('privacyMessages', '[data-page-guide="privacy-messages"]'),
        make('privacyVisibility', '[data-page-guide="privacy-visibility"]'),
        make('privacyLocation', '[data-page-guide="privacy-location"]'),
        make('privacyBlocked', '[data-page-guide="privacy-blocked"]'),
        make('privacyStanding', '[data-page-guide="privacy-standing"]'),
        make('privacyExport', '[data-page-guide="privacy-export"]'),
        make('privacyDelete', '[data-page-guide="privacy-delete"]'),
      ];
    case 'ADMIN':
      return [
        make('adminHeader', '[data-page-guide="admin-header"]'),
        make('adminStats', '[data-page-guide="admin-stats"]'),
        make('adminUsers', '[data-page-guide="admin-tab-users"]'),
        make('adminModeration', '[data-page-guide="admin-tab-reports"]'),
        make('adminAppeals', '[data-page-guide="admin-tab-appeals"]'),
        make('adminVerify', '[data-page-guide="admin-tab-verify"]'),
        make('adminFlags', '[data-page-guide="admin-tab-flags"]'),
        make('adminPlatform', '[data-page-guide="admin-tab-platform"]'),
      ];
    case 'DEVOPS':
      return [
        make('devopsHeader', '[data-page-guide="devops-header"]'),
        make('devopsNew', '[data-page-guide="devops-new"]'),
        make('devopsStats', '[data-page-guide="devops-stats"]'),
        make('devopsBoard', '[data-page-guide="devops-tab-kanban"]'),
        make('devopsErrors', '[data-page-guide="devops-tab-errors"]'),
        make('devopsHealth', '[data-page-guide="devops-tab-health"]'),
      ];
    case 'BUSINESSES':
      return [
        make('businessesHeader', '[data-page-guide="businesses-header"]'),
        make('businessesMine', '[data-page-guide="businesses-mine"]'),
        make('businessesFollowing', '[data-page-guide="businesses-following"]'),
        make('businessesPopular', '[data-page-guide="businesses-popular"]'),
        make('businessesOnMap', '[data-page-guide="businesses-on-map"]'),
      ];
    case 'BIZ-WEBSITE':
      return [
        make('websiteHeader', '[data-page-guide="website-header"]'),
        make('websiteBuild', '[data-page-guide="website-build"]'),
        make('websiteView', '[data-page-guide="website-view"]'),
        make('websiteTexts', '[data-page-guide="website-texts"]'),
        make('websiteStudio', '[data-page-guide="website-studio"]'),
        make('websiteSave', '[data-page-guide="website-save"]'),
      ];
    case 'BIZ-ROOMS':
      return [
        make('needBusiness', '[data-page-guide="needs-business"]'),
        make('roomsHeader', '[data-page-guide="rooms-header"]'),
        make('roomsKinds', '[data-page-guide="rooms-kinds"]'),
        make('roomsAdd', '[data-page-guide="rooms-add"]'),
        make('roomsEdit', '[data-page-guide="rooms-edit"]'),
        make('roomsCalendar', '[data-page-guide="rooms-calendar"]'),
        make('roomsBookings', '[data-page-guide="rooms-bookings"]'),
      ];
    case 'BIZ-CLASSES':
      return [
        make('needBusiness', '[data-page-guide="needs-business"]'),
        make('classesHeader', '[data-page-guide="classes-header"]'),
        make('classesAdd', '[data-page-guide="classes-add"]'),
        make('classesSeats', '[data-page-guide="classes-seats"]'),
        make('classesEdit', '[data-page-guide="classes-edit"]'),
      ];
    case 'BIZ-TOURS':
      return [
        make('needBusiness', '[data-page-guide="needs-business"]'),
        make('toursHeader', '[data-page-guide="tours-header"]'),
        make('toursAdd', '[data-page-guide="tours-add"]'),
        make('toursEdit', '[data-page-guide="tours-edit"]'),
      ];
    case 'BIZ-DELIVERIES':
      return [
        make('needBusiness', '[data-page-guide="needs-business"]'),
        make('deliveriesHeader', '[data-page-guide="deliveries-header"]'),
        make('deliveriesNote', '[data-page-guide="deliveries-note"]'),
        make('deliveriesNew', '[data-page-guide="deliveries-new"]'),
        make('deliveriesCopy', '[data-page-guide="deliveries-copy"]'),
        make('deliveriesSteps', '[data-page-guide="deliveries-steps"]'),
      ];
    case 'STANDING':
      return [
        make('standingHeader', '[data-page-guide="standing-header"]'),
        make('standingAppeal', '[data-page-guide="standing-appeal"]'),
      ];
    case 'TRACK':
      return [
        make('trackNumber', '[data-page-guide="track-number"]'),
        make('trackSubmit', '[data-page-guide="track-submit"]'),
        make('trackResult', '[data-page-guide="track-result"]'),
      ];
    case 'RULES':
      return [
        make('rulesHeading', '[data-page-guide="rules-heading"]'),
        make('rulesList', '[data-page-guide="rules-list"]'),
      ];
    case 'GUIDELINES':
      return [
        make('guidelinesHeading', '[data-page-guide="guidelines-heading"]'),
      ];
    case 'FORGOT':
      return [
        make('forgotEmail', '[data-page-guide="forgot-email"]'),
        make('forgotSubmit', '[data-page-guide="forgot-submit"]'),
      ];
    case 'RESET':
      return [
        make('resetPassword', '[data-page-guide="reset-password"]'),
        make('resetConfirm', '[data-page-guide="reset-confirm"]'),
        make('resetSubmit', '[data-page-guide="reset-submit"]'),
      ];
    case 'CHOOSE-ACCT':
      return [
        make('choosePersonal', '[data-page-guide="choose-personal"]'),
        make('chooseBusiness', '[data-page-guide="choose-business"]'),
      ];
    case 'ORDER-SUCCESS':
      return [
        make('orderSuccessHeader', '[data-page-guide="order-success-header"]'),
        make('orderSuccessOrders', '[data-page-guide="order-success-orders"]'),
      ];
    case 'ORDER-CANCEL':
      return [
        make('orderCancelHeader', '[data-page-guide="order-cancel-header"]'),
        make('orderCancelCart', '[data-page-guide="order-cancel-cart"]'),
      ];
    case 'OFFLINE':
      return [
        make('offlineHeading', '[data-page-guide="offline-heading"]'),
        make('offlineRetry', '[data-page-guide="offline-retry"]'),
      ];
    case 'RULE':
      return [
        make('ruleHeading', '[data-page-guide="rules-heading"]'),
        make('ruleMust', '[data-page-guide="rule-must"]'),
        make('rulePlatform', '[data-page-guide="rule-platform"]'),
        make('ruleSources', '[data-page-guide="rule-sources"]'),
      ];
    case 'APPEAL':
      return [
        make('appealHeading', '[data-page-guide="appeal-heading"]'),
        make('appealEmail', '[data-page-guide="appeal-email"]'),
        make('appealSend', '[data-page-guide="appeal-send"]'),
        make('appealCode', '[data-page-guide="appeal-code"]'),
      ];
    case 'AGREEMENT':
      return [
        make('agreementHeading', '[data-page-guide="agreement-heading"]'),
        make('agreementTabs', '[data-page-guide="agreement-tabs"]'),
        make('agreementSection', '[data-page-guide="agreement-section"]'),
      ];
    case 'SUB-RETURN':
      return [
        make('payReturnStatus', '[data-page-guide="pay-return-status"]'),
        make('payReturnReceipt', '[data-page-guide="pay-return-receipt"]'),
        make('payReturnPlan', '[data-page-guide="pay-return-plan"]'),
      ];
    case 'SUB-RECEIPT':
      return [
        make('receiptNumber', '[data-page-guide="receipt-number"]'),
        make('receiptTotal', '[data-page-guide="receipt-total"]'),
        make('receiptDownload', '[data-page-guide="receipt-download"]'),
      ];
    case 'ORDER-TOKEN':
      return [
        make('orderLinkStatus', '[data-page-guide="order-link-status"]'),
        make('orderLinkCancel', '[data-page-guide="order-link-cancel"]'),
        make('orderLinkPay', '[data-page-guide="order-link-pay"]'),
        make('orderLinkReference', '[data-page-guide="order-link-reference"]'),
        make('orderLinkReport', '[data-page-guide="order-link-report"]'),
        make('orderLinkSeller', '[data-page-guide="order-link-seller"]'),
        make('orderLinkPrivate', '[data-page-guide="order-link-private"]'),
      ];
    case 'MEMBERS':
      return [
        make('pageNotice', '[data-page-guide="page-notice"]'),
        make('pageNoticeAction', '[data-page-guide="page-notice-action"]'),
        make('membersHeading', '[data-page-guide="members-heading"]'),
        make('membersEdit', '[data-page-guide="members-edit"]'),
        make('membersList', '[data-page-guide="members-list"]'),
        make('membersAdd', '[data-page-guide="members-add"]'),
        make('membersLeave', '[data-page-guide="members-leave"]'),
      ];
    default:
      return genericSteps(make, isMobile);
  }
}

type MakeStep = (key: StepKey, target: string) => GuideStep;

/** A form the person opened inside a page, on any page: it comes before the page's own steps. */
function formSteps(make: MakeStep): GuideStep[] {
  return [
    make('pageForm', '[data-page-guide="page-form"]'),
    make('pageFormSave', '[data-page-guide="page-form-save"]'),
  ];
}

/** A page that shows only a message: not found, sign in first, taken down, could not load. */
function noticeSteps(make: MakeStep): GuideStep[] {
  return [
    make('pageNotice', '[data-page-guide="page-notice"]'),
    make('pageNoticeAction', '[data-page-guide="page-notice-action"]'),
  ];
}

/** The top bar, the menu and the page's heading: for pages without a guide of their own. */
function genericSteps(make: MakeStep, isMobile: boolean): GuideStep[] {
  return [
    make('header',      '[data-page-guide="app-header"]'),
    make(isMobile ? 'mobileNavigation' : 'navigation',
      `[data-page-guide="${isMobile ? 'mobile-navigation' : 'desktop-navigation'}"]`),
    make('generic', '[data-page-guide="main-content"]'),
  ];
}

// ── What is on the page now ────────────────────────────────────────────────
/** Markers on a whole list, whose first item stands for the rest. */
const LISTS = new Set(['marketplace-products', 'orders-list', 'showrooms-grid', 'showroom-create-category',
  'bookmarks-list', 'hashtag-posts', 'nearby-list', 'feed-posts', 'messages-list', 'admin-stats', 'my-business-tools', 'sub-features', 'rules-list']);

/** The first element for a step that is really shown (the phone and the computer version may both be in the page). */
function findTarget(selector: string): HTMLElement | null {
  if (!selector) return null;
  const found = Array.from(document.querySelectorAll<HTMLElement>(selector))
    .find((el) => typeof el.checkVisibility !== 'function' || el.checkVisibility({ visibilityProperty: true }));
  if (!found) return null;
  // The page's content as a whole is too big to point at: use its heading.
  if (found.dataset.pageGuide === 'main-content') {
    return found.querySelector<HTMLElement>('h1') ?? found.querySelector<HTMLElement>('button, a, input') ?? found;
  }
  // A long list: point at its first item, which may sit inside a few wrappers.
  let part = found;
  for (let depth = 0; LISTS.has(found.dataset.pageGuide ?? '') && depth < 6; depth += 1) {
    const first = part.firstElementChild;
    if (part.getBoundingClientRect().height <= 300 || !(first instanceof HTMLElement)) break;
    part = first;
  }
  return part;
}

/** The steps being shown, by key, and which one is open. */
type View = { keys: string[]; key: string };

/**
 * Only steps whose control is on the page are listed, so the guide never waits
 * on, counts or describes something that is not there (page guide audit PG-1 to
 * PG-3, 29 Dec 2026). The open step stays open while the page changes; if it
 * leaves the page, the nearest step that is still there takes over.
 */
function viewOf(tour: GuideStep[], fallbacks: GuideStep[][], none: GuideStep, prev: View | null): View {
  let shown = [none];
  for (const steps of [tour, ...fallbacks]) {
    const here = steps.filter((step) => findTarget(step.target));
    if (here.length > 0) { shown = here; break; }
  }
  const keys = shown.map((step) => step.key);
  if (!prev) return { keys, key: keys[0] };
  const at = prev.keys.indexOf(prev.key);
  const key = [prev.key, ...prev.keys.slice(at + 1), ...prev.keys.slice(0, at).reverse()].find((k) => keys.includes(k)) ?? keys[0];
  return key === prev.key && keys.join() === prev.keys.join() ? prev : { keys, key };
}

/** How often an open guide looks at the page again, for parts that load or move. */
const REFRESH_MS = 250;
/** How long a guide that opens by itself waits for the page's first control. */
const AUTO_OPEN_WAIT_MS = 10_000;

const sameBox = (a: DOMRect | null, b: DOMRect) =>
  !!a && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

// ── PageGuide component ────────────────────────────────────────────────────
export default function PageGuide() {
  const pathname = usePathname() || '/';
  const { t } = useTranslation();
  const words = { launcher: t('tours.launcher'), next: t('tours.next'), back: t('tours.back'), skip: t('tours.skip'), done: t('tours.done') };
  const [isMobile, setIsMobile] = useState(false);
  const tour = useMemo(() => [...formSteps(stepMaker(t)), ...buildSteps(pathname, t, isMobile)], [pathname, t, isMobile]);
  const fallback = useMemo(() => [noticeSteps(stepMaker(t)), genericSteps(stepMaker(t), isMobile)], [t, isMobile]);
  const none = useMemo(() => stepMaker(t)('noGuide', ''), [t]);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  // null until the first step is measured: the card stays transparent rather
  // than appearing at the top and jumping into place (layout shift).
  const [card, setCard] = useState<{ top: number; left: number } | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const tourRef = useRef(tour);
  useEffect(() => { tourRef.current = tour; }, [tour]);

  /** Open at the first step that is on the page now. */
  const start = useCallback(() => {
    // The phone's More menu closes, so the guide is not behind it (page guide audit PG-25).
    window.dispatchEvent(new Event('nodbusiness:page-guide-open'));
    setRect(null);
    setCard(null);
    setView(viewOf(tour, fallback, none, null));
    setOpen(true);
  }, [tour, fallback, none]);
  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; }, [start]);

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
    let timer: ReturnType<typeof setTimeout> | undefined;
    // By itself it opens only once the page has something to point at, and never over an open menu or
    // dialog (the quick actions menu, checkout): the first tap on the guide would only close what is behind it.
    const openWhenReady = (waited = 0) => {
      if (!active) return;
      if (document.querySelector('[aria-modal="true"]')) { timer = setTimeout(() => openWhenReady(waited), REFRESH_MS); return; }
      if (tourRef.current.some((step) => findTarget(step.target))) { startRef.current(); return; }
      if (waited < AUTO_OPEN_WAIT_MS) timer = setTimeout(() => openWhenReady(waited + REFRESH_MS), REFRESH_MS);
    };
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
        if (!localStorage.getItem(tourKey) && !legacyDone) openWhenReady();
      } catch { openWhenReady(); }
    }).catch(() => {});
    return () => { active = false; clearTimeout(timer); };
  }, [tourKey, tourId]);

  // Listen for open requests dispatched by the floating Page guide launcher button
  useEffect(() => {
    window.addEventListener('nodbusiness:open-page-guide', start);
    return () => window.removeEventListener('nodbusiness:open-page-guide', start);
  }, [start]);

  const steps = view?.keys ?? [];
  const index = view ? steps.indexOf(view.key) : 0;
  const current = view ? [...tour, ...fallback.flat(), none].find((step) => step.key === view.key) : undefined;
  const target = current?.target ?? '';

  const updatePosition = useCallback((scrollTarget = false) => {
    const el = findTarget(target);
    const width = Math.min(360, window.innerWidth - 32);
    if (!el) {
      // Only the "no guide here" card: near the top, centred, nothing highlighted.
      setRect(null);
      setCard((prev) => prev ?? { top: 72, left: Math.max(16, (window.innerWidth - width) / 2) });
      return;
    }

    if (scrollTarget && !pinnedInView(el)) el.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });

    requestAnimationFrame(() => {
      const bounds = el.getBoundingClientRect();
      setRect((prev) => (sameBox(prev, bounds) ? prev : bounds));
      const left = Math.max(16, Math.min(bounds.left + bounds.width / 2 - width / 2, window.innerWidth - width - 16));
      const below = bounds.bottom + 18;
      // The card's own height: a longer text makes it taller.
      const tall = (dialogRef.current?.offsetHeight || 200) + 10;
      const top = Math.max(16, Math.min(below + tall < window.innerHeight ? below : bounds.top - tall - 20, window.innerHeight - tall - 10));
      setCard((prev) => (prev?.top === top && prev.left === left ? prev : { top, left }));
    });
  }, [target]);

  useEffect(() => {
    if (!open) return;
    updatePosition(true);
    const measure = () => updatePosition(false);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, updatePosition]);

  // Parts of the page can load, move or go away while the guide is open.
  useEffect(() => {
    if (!open) return;
    let lastTop: number | null = null;
    const refresh = () => {
      setView((prev) => viewOf(tour, fallback, none, prev));
      // Pictures above it that load late can push the open step off the screen
      // after the scroll. The page itself cannot be scrolled now, so bring it
      // back once it has stopped moving.
      const box = findTarget(target)?.getBoundingClientRect();
      const outside = !!box && box.height > 0 && (box.bottom <= 0 || box.top >= window.innerHeight);
      updatePosition(outside && box.top === lastTop);
      lastTop = box?.top ?? null;
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [open, tour, fallback, none, target, updatePosition]);

  const close = useCallback(() => {
    setOpen(false);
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

  const move = (by: 1 | -1) => {
    if (index + by >= steps.length) { close(); return; }
    setView({ keys: steps, key: steps[Math.max(0, index + by)] });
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
      onClick={start}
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
      onClick={start}
      className="sr-only"
      aria-label={words.launcher}
    />

    {open && mounted && createPortal(
      <div className="fixed inset-0 z-guide" aria-label={words.launcher}>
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
                  onClick={() => move(-1)}
                  className="min-h-11 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-secondary"
                >
                  {words.back}
                </button>
              )}
              <button
                type="button"
                onClick={() => move(1)}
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
