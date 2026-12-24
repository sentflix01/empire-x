# v3.0 — Scale & Growth

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** Expansion
> **Goal:** Nodbusiness scales from Ethiopia to East Africa and beyond. The technical architecture handles 10× user growth without rewrite. New revenue streams are live. A native mobile app is available on the App Store and Play Store.

---

## Scope

| Section | File |
|---------|------|
| React Native mobile app | audit.md (not written) · tasks.md (not written) |
| Multi-country expansion | audit.md (not written) · tasks.md (not written) |
| Monetization features | audit.md (not written) · tasks.md (not written) |
| Partner & external APIs | audit.md (not written) · tasks.md (not written) |
| Microservices migration | audit.md (not written) · tasks.md (not written) |
| Community groups | audit.md (not written) · tasks.md (not written) |
| Live streaming | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

**Mobile App**
- [ ] React Native app sharing business logic with web
- [ ] Available on Google Play Store (Ethiopia)
- [ ] Available on Apple App Store
- [ ] Push notifications via FCM (Android) + APNs (iOS)
- [ ] Native camera, photo library, location permissions

**Multi-Country**
- [ ] Kenyan Shilling (KES) + M-Pesa (for plan billing only; buyers pay sellers directly)
- [ ] Nigerian Naira (NGN) + Paystack integration
- [ ] Ugandan Shilling (UGX) + MTN Mobile Money
- [ ] ~~Multi-currency wallet~~ (dropped: the wallet was retired on 2026-10-16 and the platform holds no funds)
- [ ] Localized content per country

**Monetization**
- [ ] Promoted posts: paid boosting for businesses
- [ ] Subscription tiers: Free / Pro / Business
- [ ] Featured showroom placement (paid)
- [ ] Job posting fees for companies
- [ ] Course revenue share (70% instructor / 30% platform)

**Architecture**
- [ ] Notification service separated into standalone microservice
- [ ] Feed service separated (handles high read volume)
- [ ] PostgreSQL read replicas for analytics queries
- [ ] Redis Cluster for high availability
- [ ] CDN for all static + media assets

**Community & Live**
- [ ] Community groups: create, join, post within group
- [ ] Live streaming: go live from profile, viewers can comment + tip
- [ ] Virtual gifts on live streams

---

## Dependencies

- All previous versions (v1.0 through v2.3) completed
- Mobile: Expo or bare React Native, shared API layer
- Infrastructure: Render + Vercel + Supabase / AWS / GCP for production scale
- Legal: entity registration in target countries
