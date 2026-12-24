# Nodbusiness — Development Strategy

> This folder holds the **improvement plans** for how Nodbusiness could evolve. It is not the source of truth for current behaviour: the code, `docs/decisions/` and `project-brain/` are. Where a plan here conflicts with `docs/decisions/platform-model-decisions.md` (2026-10-16), the decision wins.
>
> Every version has a dedicated folder. Every section of the app has a dedicated audit and improvement plan. ~~Work through versions in order.~~
>
> **Historical since 2026-12-21 (audit NB-140).** The version folders are planning notes from August 2026. Do not work through them. Next work: [roadmap](../product/ROADMAP.md). Ideas still open, on one page: [OPEN_IDEAS.md](OPEN_IDEAS.md).

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| UX | User Experience — the overall experience of using the product |
| UI | User Interface — visual elements users interact with |
| API | Application Programming Interface — how software systems communicate |
| SEO | Search Engine Optimization — improving visibility in search engine results |
| PWA | Progressive Web App — web app installable on a device like a native app |
| LCP | Largest Contentful Paint — Core Web Vital measuring page load speed |
| INP | Interaction to Next Paint — Core Web Vital measuring responsiveness |
| CLS | Cumulative Layout Shift — Core Web Vital measuring visual stability |
| WCAG | Web Content Accessibility Guidelines — international web accessibility standard |
| i18n | Internationalization — designing software to support multiple languages |
| AI | Artificial Intelligence |
| SaaS | Software as a Service |
| OAuth | Open Authorization — open standard for secure API authentication |
| GTM | Go-To-Market — strategy for bringing a product to market |

---

## Philosophy

> **"Don't build features. Build experiences."**

Global standard means every user interaction feels intentional — fast, clear, forgiving, and beautiful. Each version below moves the app one level closer to that standard.

---

## Go-To-Market Strategy

See **[GO_TO_MARKET.md](./GO_TO_MARKET.md)** for the full 3-phase business strategy:

| Phase | Theme | Trigger |
|-------|-------|---------|
| **Phase 1** | Community & Beta — free, invite-only showrooms | Launch → 10K users + 500 showrooms |
| **Phase 2** | Paid Plans (live) and a Developer Marketplace with AI-priced templates (**concept, not built**) | MRR > $10K + 50 developer templates |
| **Phase 3** | Universal Builder — anyone builds anything | 500 paying businesses + stable platform |

---

## Version Roadmap

Status is not tracked per version: many of these areas already exist in the code (feed, marketplace orders, showrooms, messaging, admin, AI). Check the code before starting a version. **Not available (corrected 2026-12-21, NB-139):** jobs, events, courses and tasks are deferred ([POST_LAUNCH_FEATURES.md](../product/POST_LAUNCH_FEATURES.md)); business API keys and webhooks have tables and lists, but nothing sends or accepts them and creating one is switched off (`business_integrations`). What exists today is in the [roadmap](../product/ROADMAP.md).

| Version | Theme | Focus | Status |
|---------|-------|-------|--------|
| [v1.0 — Foundation](./v1.0-foundation/README.md) | Skeleton Quality | Empty states, loading states, error states, mobile polish | Not tracked |
| [v1.1 — Onboarding & Auth](./v1.1-onboarding-auth/README.md) | First Impression | Registration flow, onboarding, profile setup, OTP UX | Not tracked |
| [v1.2 — Feed & Social](./v1.2-feed-social/README.md) | Core Loop | Feed quality, post composer, stories, likes, comments, hashtags | Not tracked |
| [v1.3 — Marketplace](./v1.3-marketplace/README.md) | Commerce | Product listings, search/filter, cart, checkout, orders | Not tracked |
| [v1.4 — Showrooms](./v1.4-showrooms/README.md) | Business Identity | Showroom builder, sections, templates, public view, SEO | Not tracked |
| [v1.5 — Tasks & Gigs](./v1.5-tasks-gigs/README.md) | Service Economy | Task board, bidding, map view, task completion flow | Deferred, not active |
| [v1.6 — Messaging](./v1.6-messaging/README.md) | Real-time Communication | DMs, groups, channels, presence, media, notifications | Not tracked |
| [v1.7 — Discover](./v1.7-discover/README.md) | Content Discovery | Search, explore, hashtags, trending, nearby map, suggestions | Not tracked |
| [v1.8 — Jobs, Events, Courses](./v1.8-jobs-events-courses/README.md) | Community Value | Job board, event listings, course pages, applications | Deferred, not active |
| [v1.9 — Wallet & Payments](./v1.9-wallet-payments/README.md) | Money Flow | Wallet, top-up, withdraw, Stripe, Chapa, commissions, referral | Retired (wallet and commission removed 2026-10-16) |
| [v2.0 — Performance & PWA](./v2.0-performance-pwa/README.md) | Speed & Installability | Core Web Vitals, PWA, offline, image optimization, code splitting | Not tracked |
| [v2.1 — Accessibility & i18n](./v2.1-accessibility-i18n/README.md) | Inclusion | WCAG 2.1 AA, Amharic, keyboard nav, screen reader support | Not tracked |
| [v2.2 — Admin & Analytics](./v2.2-admin-analytics/README.md) | Platform Health | Admin panel, seller analytics, moderation, feature flags | Not tracked |
| [v2.3 — AI & Intelligence](./v2.3-ai-intelligence/README.md) | Smart Features | AI assistant, feed ranking, product descriptions, smart search | Not tracked |
| [v2.4 — Developer Platform](./v2.4-developer-platform/README.md) | Open Infrastructure | Public API, webhooks, OAuth, embed widget, integration marketplace | Not built |
| [v3.0 — Scale & Growth](./v3.0-scale-growth/README.md) | Expansion | Mobile app, multi-language, partner APIs, monetization | Not tracked |

---

## How to Use This Folder

> **Outdated (2026-12-21):** the steps below describe how the plans were used in August 2026. Read a folder only for its history.

1. **Open the current version folder** — each has a `README.md` with scope, goals, and success criteria
2. **Read the audit** — each section has an `audit.md` showing current state vs. target state
3. **Follow the tasks** — each section has a `tasks.md` with step-by-step implementation checklist
4. **Update status** — mark tasks done as you complete them

---

## Global Standards Reference

Every improvement in this strategy is measured against:

- **UX:** Material Design 3, Apple HIG, Nielsen's 10 Usability Heuristics
- **Performance:** Core Web Vitals (LCP < 2.5s, INP < 200ms, CLS < 0.1)
- **Accessibility:** WCAG 2.1 Level AA
- **Security:** OWASP Top 10, CSP, secure headers
- **API:** RESTful conventions, consistent error shapes, versioning
- **Code:** Clean Architecture, DRY, single responsibility, tested

---

*Last updated: 2026-12-21*
