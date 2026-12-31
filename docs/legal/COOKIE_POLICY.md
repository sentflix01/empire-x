# Nodbusiness — Cookie Policy

> **Classification:** Public policy (draft until published)
> **Version:** 1.0
> **Effective Date:** to be set on publication (owner action; the earlier "October 2026" was never confirmed)
> **Last Updated:** 2026-12-31 (shared-location and map reminder entries added to the localStorage list; 2026-12-30: feed banner pause and push notification choice added to the localStorage list; 2026-12-09: in-app Cookie tab now shows this table, audit NB-123; §7 no longer points to a cookie settings page or "Clear All Data" button that do not exist). A lawyer should review it before the production clone launches.

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| CDN | Content Delivery Network |
| CSRF | Cross-Site Request Forgery |
| GDPR | General Data Protection Regulation |
| PII | Personally Identifiable Information |
| SDK | Software Development Kit |

---

## 1. What Are Cookies

Cookies are small text files stored on your device (computer, phone, tablet) when you visit a website. They help websites remember your preferences, keep you logged in, understand how you use the site, and show relevant content.

**We use cookies and similar technologies** (localStorage, sessionStorage, IndexedDB, pixel tags) — collectively "Cookies" in this policy.

---

## 2. Cookies We Set

> **Rewritten 2026-12-05 from the code.** Nodbusiness sets **only strictly
> necessary cookies**. It sets no analytics, advertising or social-media
> cookies, so no consent banner is needed today. If a non-essential cookie is
> ever added, a consent banner must ship first and this table must be updated.
> Legal wording: pending counsel review.

| Cookie | Set by | Purpose | Duration | Flags |
|--------|--------|---------|----------|-------|
| `refresh_token` | Backend (`backend/routes/auth.ts`) | Keeps you signed in: used only to get a new short-lived access token | 7 days | HttpOnly, Secure in production, SameSite Lax or None (cross-site frontend/API), path `/api/auth` |
| `nb_auth` | Frontend (`frontend-next/lib/api/client.ts`) | Hint value `1` that tells the site you are signed in, so it can route you; contains no token or personal data | 7 days | SameSite Lax, Secure on HTTPS |
| `demo_session`, `demo_track1` | Backend (`backend/middleware/demoEnvironment.ts`) | Only in the isolated demo showcase: keeps a demo session separate from real accounts | Until the demo session expires | HttpOnly |

The access token itself is **not** stored in a cookie or in local storage; it
is held in memory and is gone when the tab closes. The frontend deletes any
old `access_token` cookie left by earlier versions.

---

## 3. Third-Party Cookies

We do not embed third-party trackers. Some features send you to another
company's site, which applies its own cookie policy there:

| Provider | When | Notes |
|----------|------|-------|
| Google | "Sign in with Google" popup | Cookies are set on Google's domain, not ours |
| Stripe / Chapa | Paying for a business subscription | Checkout runs on the provider's page |
| OpenStreetMap tile servers | Viewing maps | Map images are loaded from their servers; we do not set cookies for them |

---

## 4. Local Storage & Similar Technologies

These are not cookies and are never sent to our servers automatically. They
stay in your browser until you clear them.

| Technology | What we keep there |
|------------|--------------------|
| **localStorage** | Preferences (theme, language `empire_lang`, guide/tour seen, feed banner paused `nodbusiness_banner_paused`, which account push notifications are on for `nodbusiness_push_user`, that this device updates your shared location `nodbusiness_share_location_<user id>` (time of the last update, no place), map reminder hidden for a business `nodbusiness_map_reminder_off_<business id>`, AI assistant position and chat history, builder drafts, studio panel settings) |
| **sessionStorage** | Your signed-in user's basic profile for this tab (`nodbusiness-auth`), dismissed banners, splash screen seen |
| **IndexedDB / local queue** | Messages waiting to be sent while offline (`lib/messageSendQueue.ts`) |
| **Service worker cache** (`sw.js`) | App files for offline use and push notifications |

You can clear all of them in your browser settings (site data).

---

## 5. Consent

Because we only use strictly necessary cookies and storage, we do not show a
cookie consent banner and do not keep consent records. There is no cookie
settings page in the app.

---

## 6. Cookie Duration

| Cookie | Duration |
|--------|----------|
| `refresh_token` | 7 days, renewed when you use the site |
| `nb_auth` | 7 days |
| Demo cookies | Length of the demo session |

---

## 7. Your Rights

| Right | Cookies |
|-------|---------|
| **Withdraw Consent** | Not needed: only strictly necessary cookies are set, so none rely on consent |
| **Delete Cookies** | Browser settings → Clear site data (clearing `refresh_token` signs you out) |
| **Block Cookies** | Browser settings (may break Essential functions) |
| **Access Logs** | Request via nodbusinesses@gmail.com |

---

## 8. Changes to This Policy

- **Material changes:** 30 days notice via email + dashboard banner
- **Version history:** Maintained at bottom of this document
- **Continued use** after effective date = acceptance

---

## 9. Contact

**Nodbusiness**  
Addis Ababa, Ethiopia  
**Privacy Email:** nodbusinesses@gmail.com  
**DPO Email:** nodbusinesses@gmail.com  

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | October 2026 | Initial release |
| 1.1 | 2026-12-05 | Cookie list rebuilt from the code; consent-banner claims removed (draft, pending counsel review) |
| 1.2 | 2026-12-09 | Published in the app's Cookie tab with the same table (the tab listed `access_token` and `_vercel_jwt`); §7 corrected |

---

*Confidential. For Nodbusiness Technologies internal use only.*