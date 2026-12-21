/**
 * "Where it appears": a plain-language area for each key group, plus the
 * screens that use the key (found by scanning the code). Gives the
 * translator the context a short label needs ("Post" the button vs "a post").
 */
import fs from 'node:fs';
import path from 'node:path';
import { FRONTEND } from './shared.mjs';

/** Key group → area, in the order the workbook lists them. */
export const AREAS = {
  common: 'Shared words (buttons and labels used everywhere)',
  nav: 'Menus and navigation',
  shell: 'App frame (top bar, side menu, phone menus)',
  languagePicker: 'Language picker',
  landing: 'Landing page (before sign-in)',
  auth: 'Sign in, register, password',
  onboarding: 'First-time setup',
  home: 'Home feed',
  feed: 'Feed',
  composer: 'Writing a post',
  postCard: 'Post in the feed',
  postCardMenu: 'Post menu',
  postMenu: 'Post menu',
  commentMenu: 'Comment menu',
  editPost: 'Editing a post',
  report: 'Reporting content',
  reactions: 'Reactions (like, love…)',
  photoViewer: 'Photo viewer',
  spotlight: 'Business spotlight in the feed',
  businessFeed: 'Business feed',
  ticker: 'Ticker bar',
  stories: 'Stories',
  profile: 'Profile page',
  editProfile: 'Edit profile',
  verification: 'Identity verification',
  partners: 'Partnerships',
  website: 'Business website panels',
  websiteStatus: 'Business website status',
  messages: 'Messages and chats',
  notifications: 'Notifications',
  search: 'Search',
  explore: 'Explore',
  friendsPage: 'Friends',
  nearby: 'Nearby map',
  distance: 'Distance filter',
  marketplace: 'Marketplace',
  product: 'Product page',
  productForm: 'Listing or editing a product',
  scanner: 'Barcode scanner',
  quickScan: 'Scan many products',
  cart: 'Cart',
  checkout: 'Buying (the Buy window)',
  orderStatus: 'Buyer’s order page',
  orders: 'Orders',
  requestPricing: 'Seller sets the price of a request',
  reviews: 'Reviews',
  rooms: 'Hotel rooms and bookings',
  bookmarks: 'Saved items',
  business: 'Business profile',
  businessType: 'Business type picker',
  businessForm: 'Create or edit a business',
  businessesPage: 'Businesses directory',
  paymentAccounts: 'Business payment accounts',
  visibility: 'Who can view a business',
  billing: 'Subscription plans',
  billingHistory: 'Billing history',
  chapa: 'Paying for a plan with Chapa',
  testMode: 'Payment test mode',
  receipt: 'Plan payment receipt',
  payReturn: 'After paying for a plan',
  wallet: 'Wallet',
  account: 'Account settings',
  mfa: 'Two-factor sign-in',
  showrooms: 'Showrooms (business websites)',
  showroomWizard: 'Showroom setup wizard',
  studio: 'Showroom builder (Studio)',
  builder: 'Showroom builder: sections and fields',
  site: 'Published website (what visitors see)',
  promo: 'Promotions',
  referral: 'Referral',
  coupons: 'Coupons',
  admin: 'Admin tools',
  ai: 'AI assistant',
  push: 'Push notifications',
  notFound: 'Page not found',
  tours: 'Page tours (step-by-step guides)',
  appeals: 'Appeals and account standing (moderation decisions)',
  guidelines: 'Community Guidelines (legal text, needs legal review)',
  track: 'Track a delivery (public page)',
  ownerPages: 'Business owner pages (shared words)',
  classes: 'Owner: classes and courses',
  toursOwner: 'Owner: tours and departures',
  privacyPage: 'Settings: Privacy & Security',
  telegram: 'Settings: Telegram notifications',
  analytics: 'Owner: business analytics',
  deliveries: 'Owner: deliveries and tracking numbers',
};

/** Page tour steps: the first word of the step name → the page it explains. */
const TOUR_PAGES = {
  header: 'every page', navigation: 'every page', mobile: 'every page', generic: 'every page',
  landing: 'Landing page', register: 'Register', login: 'Sign in', onboard: 'First-time setup',
  feed: 'Feed', marketplace: 'Marketplace', product: 'Product pages', scan: 'Scan products',
  businesses: 'Businesses', biz: 'Create or edit a business', inventory: 'Inventory', sub: 'Subscription',
  showroom: 'Showrooms', showrooms: 'Showrooms', profile: 'Profile', messages: 'Messages', chat: 'A chat',
  notif: 'Notifications', notifications: 'Notifications', friends: 'Friends', order: 'Orders', orders: 'Orders',
  cart: 'Cart', wallet: 'Wallet', bookmarks: 'Saved items', nearby: 'Nearby map', hashtag: 'Hashtag page',
  coupons: 'Coupons', referral: 'Referral', scorecard: 'Scorecard', analytics: 'Analytics', settings: 'Settings',
  account: 'Account', privacy: 'Privacy', admin: 'Admin', devops: 'DevOps', explore: 'Explore', search: 'Search',
};

const DIRS = ['app', 'components', 'views', 'lib', 'hooks'];

function files(dir) {
  const abs = path.join(FRONTEND, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
    const rel = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' || d.name === '__tests__' ? [] : files(rel);
    return /\.(tsx?|jsx?)$/.test(d.name) && !/\.test\./.test(d.name) ? [rel] : [];
  });
}

/** A readable screen name from a file path: views/ProductDetail.tsx → "ProductDetail". */
function screenName(file) {
  const base = path.basename(file).replace(/\.(tsx?|jsx?)$/, '');
  return base === 'page' || base === 'index' ? path.basename(path.dirname(file)) : base;
}

/** key → Set of screen names that use it literally. */
export function keyUsage() {
  const usage = new Map();
  for (const file of DIRS.flatMap(files)) {
    const src = fs.readFileSync(path.join(FRONTEND, file), 'utf8');
    const prefix = /const tr = \([^)]*\) =>[^\n]*\bt\(`([\w.]+\.)\$\{key\}`/.exec(src)?.[1] ?? '';
    for (const m of src.matchAll(/\b(t|tr|tx|i18n\.t)\(\s*['"]([a-zA-Z][\w-]*(?:\.[\w-]+)+)['"]/g)) {
      const key = (m[1] === 'tr' ? prefix : '') + m[2];
      if (!usage.has(key)) usage.set(key, new Set());
      usage.get(key).add(screenName(file));
    }
    // Keys stored as strings and translated later (labels in lists, error states).
    for (const m of src.matchAll(/['"`]([a-z][\w]*\.[\w.]+)['"`]/g)) {
      if (!usage.has(m[1])) usage.set(m[1], new Set());
      usage.get(m[1]).add(screenName(file));
    }
  }
  return usage;
}

export function whereItAppears(key, usage) {
  const group = key.split('.')[0];
  const step = /^tours\.steps\.([a-z]+)/.exec(key)?.[1];
  if (step) return `${AREAS.tours} · ${TOUR_PAGES[step] ?? step}`;
  const area = AREAS[group] ?? group;
  const base = key.replace(/_(one|other|zero|two|few|many)$/, '');
  const screens = [...(usage.get(key) ?? usage.get(base) ?? [])].slice(0, 3);
  const where = screens.length ? `${area} · ${screens.join(', ')}` : area;
  // The publish checklist is a legal acknowledgement: flag it for the reviewer.
  return key.startsWith('studio.checklist.') ? `${where} · legal text, needs legal review` : where;
}

export function areaOrder(key) {
  const i = Object.keys(AREAS).indexOf(key.split('.')[0]);
  return i === -1 ? 999 : i;
}
