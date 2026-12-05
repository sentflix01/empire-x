# Nodbusiness — Mobile Strategy

> How Nodbusiness reaches mobile users globally — PWA today, native apps in future phases.
> Reference market: Ethiopia (Android-dominant). Principle applies globally.
> Last updated: 2026-12-05

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| PWA | Progressive Web App |
| TWA | Trusted Web Activity — Android wrapper for PWAs |
| APK | Android Package — Android app installation file |
| CDN | Content Delivery Network |
| API | Application Programming Interface |
| SDK | Software Development Kit |
| UI | User Interface |
| UX | User Experience |
| FCM | Firebase Cloud Messaging — push notification service |
| VAPID | Voluntary Application Server Identification — Web Push keys |
| LCP | Largest Contentful Paint — Core Web Vital |
| CLS | Cumulative Layout Shift — Core Web Vital |
| INP | Interaction to Next Paint — Core Web Vital (replaced FID in March 2024) |
| WebAuthn | Web Authentication — browser biometric auth standard |

---

## Current State: Progressive Web App (PWA)

Nodbusiness is currently a **PWA** — a web app that behaves like a native app on mobile.

### What Works Today
- **Install to home screen** — users see an Nodbusiness icon, no App Store needed
- **Push notifications** — works on Android Chrome; limited on iOS Safari
- **Offline indicator** — service worker installed (`public/sw.js`)
- **Fast loading** — Next.js static generation + Vercel Edge CDN
- **Responsive UI** — all views designed mobile-first

### PWA Limitations
| Limitation | Impact | Workaround |
|---|---|---|
| iOS push notifications | No push on iPhone (Safari < iOS 16.4) | Use in-app notifications via socket |
| App Store discovery | Not in App Store = harder to discover | Google Play Store (TWA) — see below |
| Background sync | Limited support | BullMQ for server-side retries |
| Camera access | Works but UX inferior to native | `getUserMedia()` works for posts |
| Biometric auth | Not available via PWA | WebAuthn API (planned) |

---

## Phase 1: PWA + Trusted Web Activity (Android)

**Trusted Web Activity (TWA)** wraps the PWA in a thin Android shell and publishes to Google Play Store.

### Why TWA First
- Reuses 100% of existing frontend code
- Gets Nodbusiness into Google Play Store (important for discovery in Ethiopia)
- Android dominates Ethiopian smartphone market (85%+ market share)
- Takes 1–2 weeks to implement

### Implementation Steps
```bash
# Install Bubblewrap CLI
npm install -g @bubblewrap/cli

# Initialize TWA project
bubblewrap init --manifest https://nodbusiness.vercel.app/manifest.json   # use the production domain once one is chosen

# Build APK
bubblewrap build

# Sign and upload to Google Play
# Need: Google Play Developer account ($25 one-time fee)
```

### Requirements for TWA
- `manifest.json` already exists ✅
- HTTPS everywhere ✅
- PWA icons in all sizes (72, 96, 128, 144, 152, 192, 384, 512px) — check current icons
- `assetlinks.json` file at `/.well-known/assetlinks.json` linking domain to app

---

## Phase 2: React Native App (6–12 months)

### Why React Native
- Share ~60% of business logic with the web app (API calls, data models, utilities)
- Strong Ethiopian developer community familiar with JavaScript/TypeScript
- Expo managed workflow = faster development
- True native push notifications on iOS

### Architecture for React Native

```text
Shared Code (TypeScript)
├── /api/         ← Already exists, reuse as-is
├── /lib/         ← Auth, socket, push — reuse
├── /store/       ← Zustand slices — reuse 100%
└── /types/       ← TypeScript types — reuse 100%

Web-only Code
└── /components/  ← Tailwind components (web)
    /views/       ← Next.js pages

Native-only Code (new)
├── /screens/     ← React Native screens
├── /components/  ← React Native components (StyleSheet)
└── /navigation/  ← React Navigation setup
```

### Key Features to Prioritize in Native App
1. Push notifications (true background push, not dependent on browser)
2. Camera integration (direct from phone camera for product photos)
3. Biometric login (Face ID / Touch ID)
4. Better offline mode with AsyncStorage
5. App Store optimization (screenshots, localisation)

---

## Phase 3: iOS App (12–18 months)

iOS App Store requires:
- Apple Developer Account ($99/year)
- Xcode + macOS for building
- App Store review process (7–14 days per release)
- Privacy manifest (required since iOS 17)

Ethiopian iPhone market share: ~15% and growing. Worth the investment at scale.

---

## Push Notification Strategy by Platform

| Platform | Method | Current Status |
|---|---|---|
| Android Chrome (PWA) | Web Push API | ✅ Working |
| Android App (TWA) | Web Push API | ✅ Same as PWA |
| Android App (React Native) | Firebase Cloud Messaging (FCM) | ❌ Not built |
| iOS Safari (PWA, iOS 16.4+) | Web Push API | ⚠️ Limited |
| iOS App (React Native) | Apple Push Notification Service (APNs) | ❌ Not built |

### Migration to FCM/APNs (When React Native is built)

Illustrative sketch only. Today `push_subscriptions` stores Web Push subscriptions
(`endpoint`, `p256dh`, `auth`; `backend/db/migrate2.js`); native device tokens would need a
new table or columns, so the `token, platform` query below does not run against today's schema.

```javascript
// backend/routes/push.ts (sketch)
// Current: web-push VAPID
// Future: firebase-admin for FCM

const admin = require('firebase-admin');

async function sendPushToUser(userId, title, body, url) {
  // Get user's device tokens from DB
  const { rows } = await pool.query(
    'SELECT token, platform FROM push_subscriptions WHERE user_id = $1',
    [userId]
  );
  
  for (const { token, platform } of rows) {
    if (platform === 'web') {
      await sendWebPush(token, title, body, url); // existing
    } else if (platform === 'android' || platform === 'ios') {
      await admin.messaging().send({
        token,
        notification: { title, body },
        data: { url },
        android: { priority: 'high' },
        apns: { payload: { aps: { sound: 'default' } } }
      });
    }
  }
}
```

---

## Mobile UX Standards

### Touch Targets
- Minimum 44×44px for all tappable elements
- Current violations: some icon-only buttons are 32×32 — fix in accessibility audit

### Bottom Navigation (Mobile)
Current phone bottom bar (`navigation_v2` flag, on by default since the
2026-11-26 navigation redesign; `frontend-next/components/layout/AppLayout.tsx`):
1. More (menu; shows the Messages unread count)
2. Businesses
3. Friends
4. Marketplace
5. Settings

Messages moved to the sidebar and the More menu. With `navigation_v2` off, the
earlier bar (More, Explore, Messages, Friends, Home) returns.

### Swipe Gestures (Planned)
- Swipe right on a chat to reply
- Swipe left on an order to see options
- Pull-to-refresh on feed

### Safe Area Handling
```tsx
// Already implemented in ChatRoom.tsx:
style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
// Apply this pattern to all bottom-fixed UI elements
```

---

## App Store Optimisation (ASO)

### Google Play Store Listing
- **App name:** Nodbusiness — Ethiopian Superapp
- **Short description:** Social, marketplace & business tools for Ethiopia
- **Category:** Social / Business
- **Keywords:** Ethiopian marketplace, Amharic social media, business app Ethiopia, Chapa payment, Telebirr

### Screenshots Required (Play Store)
- Feed with posts (social feature)
- Marketplace with products
- Showroom Studio (business builder)
- Chat room
- Order management
- Direct order with seller payment details

### Ratings Strategy
- Prompt for rating after: first completed order, 5th session, first message sent
- Use in-app rating prompt (Google Play In-App Review API)
- Respond to every Play Store review within 48 hours

---

## Offline Mode Plan

What should work without internet:
- Read cached feed posts (last 50)
- Read cached chat messages (last 100 per conversation)
- View your own products
- Draft a post (save to IndexedDB, send when online)
- View your orders

Implementation:
```javascript
// Service worker cache strategy
// frontend-next/public/sw.js — currently minimal
// Add:
// - Cache feed API responses (stale-while-revalidate)
// - Cache product images (cache-first)
// - Cache user profile (stale-while-revalidate)
// - Queue failed mutations (background sync)
```
