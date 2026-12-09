# Nodbusiness — Feature Flags & Rollout Strategy

> How Nodbusiness ships features safely: the real flag registry, how evaluation works, and the
> rollout rules every engineer follows.
> **This page is generated against `backend/lib/featureFlags.ts` — the code is the source of
> truth. Update this doc in the same PR that changes `DEFAULT_FLAGS`.**
> Last updated: 2026-12-09

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| A/B | A/B testing — comparing two variants to measure which performs better |
| API | Application Programming Interface |
| SDK | Software Development Kit |

---

## 1. How the flag system works (actual implementation)

Priority order — highest wins:

1. **Environment variable** `FF_<FLAG_NAME>` (`true` / `1` → on; anything else → off)
2. **Redis** key `ff:<flag_name>` holding a JSON `{enabled, rollout}` payload — lets admins flip flags live without a redeploy (`setFlag()`)
3. **Hardcoded defaults** in `DEFAULT_FLAGS` (`backend/lib/featureFlags.ts`)

Evaluation semantics:

- `enabled: false` → always off.
- `rollout: 100` → on for everyone.
- Otherwise → deterministic per-user hash of `userId % 100 < rollout`, so a user's assignment never flips between requests.

API: `isEnabled(flagName, userId?)`. There is no PostgreSQL table and no frontend flag SDK;
the frontend consumes flags through `/api/flags` when needed.

**Emergency kill switch:** set the Redis key via `setFlag(name, false)` (or `redis-cli SET ff:<name> '<{"enabled":false,"rollout":0}>' EX 3600`). This takes effect immediately with no redeploy, **unless an `FF_<NAME>` env var is set for that flag**: the env var wins, and Redis or the admin panel then change nothing. `render.yaml` sets `FF_STRIPE_PAYMENTS` and `FF_CHAPA_PAYMENTS`, so those two are switched off only by changing the env var in Render and deploying (audit NB-015).
Changing an `FF_*` env var in Render triggers a redeploy — it is *not* the fast path.

---

## 2. Flag registry (matches `DEFAULT_FLAGS` exactly)

### Payments
| Flag | Default | Description |
|------|---------|-------------|
| `stripe_payments` | ✅ on (100%) | Stripe hosted checkout (automatic payment methods) |
| `chapa_payments` | ❌ off | Chapa local payment integration (ETH) |

### AI
| Flag | Default | Description |
|------|---------|-------------|
| `ai_description_gen` | ✅ on (100%) | AI product description generator |
| `stories` | ✅ on (100%) | Stories (24-hour posts). Off: lists return empty, story actions answer 503, the bar hides; nothing is deleted (`FF_STORIES`) |
| `ai_chat` | ✅ on (100%) | AI chat assistant |
| `page_guided_tours` | ❌ off | Opens the page guide by itself on a first visit (never on sign-in, register or password pages). The **Page guide** button works either way. Default off: owner decision 6 Nov 2026 (audit F-031) |

The public page guide checks only `GET /api/flags/page-guided-tours`; its completion state is stored in the user's browser. See [Page Guided Tours](PAGE_GUIDED_TOURS.md) for behavior and rollout details.

### Commerce & logistics
| Flag | Default | Description |
|------|---------|-------------|
| `delivery_tracking` | ✅ on (100%) | Delivery timeline tracking |
| `return_requests` | ✅ on (100%) | Return and refund requests |
| `invoice_generator` | ✅ on (100%) | PDF invoice generation |
| `low_stock_alerts` | ✅ on (100%) | Low-stock alerts for sellers |
| `nearby_product_search` | ✅ on (100%) | Product/shop search on Nearby map |
| `promoted_posts` | ❌ off | Promoted posts / ads system |

### Social & discovery
| Flag | Default | Description |
|------|---------|-------------|
| `personalized_feed` | ❌ off | Ranked feed algorithm instead of chronological |
| `map_clustering` | ✅ on (100%) | Map pin clustering |
| `profile_peek` | ✅ on (100%) | Profile peek modal on map markers |
| `swipe_feed` | ❌ off | TikTok-style swipe feed |
| `community_groups` | ❌ off | Community groups feature |

### Media & engagement
| Flag | Default | Description |
|------|---------|-------------|
| `video_posts` | ❌ off | Allow video uploads in posts |
| `virtual_gifts` | ❌ off | Virtual gifting on posts |
| `live_streaming` | ❌ off | Live streaming via Agora/LiveKit |

### Account & platform
| Flag | Default | Description |
|------|---------|-------------|
| `two_factor_auth` | ❌ off | TOTP two-factor authentication |
| `business_hours` | ❌ off | Business hours and appointment booking |
| `business_integrations` | ❌ off | Business webhooks and API keys. Off: `POST /api/business-webhooks`, `PUT /api/business-webhooks/:id` and `POST /api/business-api-keys` answer `503 FEATURE_DISABLED`; listing and revoking stay open and existing rows are kept. Plans show these as "Coming soon, not included yet". Turn on only once delivery (webhooks) or key authentication (API keys) is built (`FF_BUSINESS_INTEGRATIONS`). Decision 2026-12-09 App batch, decision 6; audit NB-003, NB-034 |
| `business_type_picker` | ✅ on (100%) | Create/Edit Business picks Category › Subcategory › Type, and Showroom Studio's template step shows the same groups. Off: the older 9-category grid comes back; saved data is kept. Public check: `GET /api/flags/business-type-picker`. Decision 2026-11-25 |
| `navigation_v2` | ✅ on (100%) | Navigation redesign: Social \| Business tabs at the top of the feed; sidebar top section Home, Profile, Messages (Friends, Businesses and Marketplace under Discover; Explore and the sidebar Personal \| Business pills removed); phone bottom bar More (with the unread-messages count), Businesses, Friends, Marketplace, Settings (opens the settings menu; the More drawer's footer keeps only Log out); no Messages icon in the phone top bar. Off: the earlier navigation. Public check: `GET /api/flags/navigation-v2`. Decision 2026-11-26 |
| `language_picker` | ✅ on (100%) | Language picker, opened from Settings → Language on every device (no top-bar button since 28 Nov 2026; the landing page keeps its EN ⇄ አማ switch): choose by country or by language, each row with a flag (🇪🇹 ET AM (አማ) አማርኛ); suggestions from the visitor's location (asked once; only the country is kept, on the device) or from their profile and browser language; the Settings row shows the chosen short form (አማ, OM, EN). Only English and Amharic translate the app today; other choices are saved and shown in English. Off: Settings → Language flips English ⇄ Amharic. Public check: `GET /api/flags/language-picker`. Decision 2026-11-26 |

---

## 3. Rollout rules (engineering standard)

1. New features ship with the flag defaulting to **off** and registered in `DEFAULT_FLAGS`.
2. Rollout ladder: internal → 1% → 10% → 50% → 100%. Spend at least one day at each step and watch the error feed (`/admin/devops`) between steps.
3. Every flag has a documented owner. A flag at 100% for two consecutive releases gets its check removed (flag-cleanup PR).
4. Flags are not A/B tests: they gate availability; experiments need assignment + measurement (see `product/A_B_TESTING.md`).
5. Changing a flag's default or adding/removing a flag requires updating §2 of this document in the same PR.

---

## 4. Related documents

- `product/A_B_TESTING.md` — experiment design and statistics
- `backend/lib/featureFlags.ts` — implementation
- `operations/ENVIRONMENT_VARIABLES.md` — `FF_*` overrides
