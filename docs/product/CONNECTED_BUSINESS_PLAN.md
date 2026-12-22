# Connected businesses plan: companies that already have a website or system

Last updated: 2026-12-22

> **Status: planned, not built.** The owner asked for this plan on 22 Dec 2026.
> Every design choice in it is **Proposed (owner to confirm)** until the
> questions in §13 are answered in `project-brain/DECISIONS.md`.

## 1. The idea in one paragraph

A company that already has its own website or system (an airline, a taxi app, a
telecom, a ministry, a large shop) does not rebuild it in Studio. It takes an
**Enterprise** plan, its developer follows our documentation and connects the
company's **own API**, and then anyone on its team uses **no-code screens** to
choose what to show, preview it, publish it to the **business feed** and watch
that it keeps working. The price follows the number of connected endpoints.

**One endpoint = one selling point = one tab on the feed card.**

| Example company | Endpoint it connects | On the card | Button (opens their site) |
|---|---|---|---|
| Airline | Flight offers | Route, photo, price from | Book |
| Airline | Holiday packages | Package, photo, price | View |
| Telecom | Data packages | Package, size, price | Buy |
| Large shop | Products | Product, photo, price | Order |
| Ministry | Services | Service name, fee, what to bring | Apply |

These are illustrations. None of these organisations has agreed to anything.

## 2. How this fits the two kinds of builder

| | Who calls whom | Plan |
|---|---|---|
| A. No-code owner | Builds in Studio | Built |
| B. Skilled developer | **Their app calls our API** and runs inside Nodbusiness | [DEVELOPER_PLATFORM_PLAN.md](DEVELOPER_PLATFORM_PLAN.md) |
| **B, connected company (this plan)** | **We call their API** and draw the result in our own card | This document |

This plan needs no foreign code in our pages, so it carries less risk than the
mini-app plan and can be built first. They share API keys and webhooks
(phase B0 there), which this plan needs only in phase C3.

## 3. What was found (22 Dec 2026)

### Showing the live website inside the feed does not work

A plain request to the home page of each of the 600 reference sites
(`note/template-reference-sites/sites.csv`) loaded 486 of them:

| Of the 486 | Sites | Share |
|---|---|---|
| Forbid being framed by another site (`X-Frame-Options` or CSP `frame-ancestors`) | 296 | 61% |
| Allow it | 190 | 39% |
| Publish a title and an image for a preview card | 303 | 62% |

Limits: home pages only, response headers and HTML only, not opened in a real
frame. The home pages of Ethiopian Airlines, Yango, Safaricom Ethiopia and the
government e-services portal also forbid it. Even an allowed frame can lose
login and checkout when the browser blocks third-party cookies
([Privacy Sandbox](https://developers.google.cn/privacy-sandbox/cookies/guides/payments?hl=en)).
So we show the **data** in our own card, never the site in a frame.

### What some organisations offer today

| Organisation | Found | Meaning for us |
|---|---|---|
| Ethiopian Airlines | A [documented NDC API](https://ndc-doc.ethiopianairlines.com/); [access](https://ndc-doc.ethiopianairlines.com/faq) is for travel agencies, by agreement, with an IATA number, tests and a deposit | Real only through an agreement |
| Ethio telecom | [Payment integration documents](https://developer.ethiotelecom.et/docs/In%20App%20SDK%20Integration/Introduction); no public package catalogue found | They would provide an endpoint for us |
| Safaricom Ethiopia | An M-PESA developer portal was [reported](https://techafricanews.com/2025/03/12/m-pesa-opens-doors-for-mekelle-developers-with-new-api-portal/); no public package catalogue found | Same |
| Yango, RIDE | No public ride API found | Same |
| Government | [Fayda](https://id.gov.et/authentication) identity for approved partners; no public API found for MESOB services | Same; official links first |

A company does not need a public API. It needs **one read-only address that
returns a list**, which its own developer can write from our documentation.

### What our code already has

| Piece | State | Where |
|---|---|---|
| Call an outside API with a stored key | **Built** (none, bearer, header or query key); key encrypted | `backend/services/proxyGateway.ts`, `credentialEncryption.ts` |
| Match their fields to ours | **Built** for text paths such as `data.name` | `applyMappings`, `components/showroom/FieldMapperPanel.tsx` |
| Cache, last good data for 7 days, stop calling after 5 failures | **Built** | `proxyGateway.ts` |
| Health record of each call | **Built**, never cleaned up | `external_health_records` (`backend/db/migrate10.js`) |
| **Visitors see the data** | **No.** Only the Studio field-mapping preview calls `/api/proxy`. Published sites and feed cards never load it. | search for `api/proxy` in `frontend-next/` |
| Belongs to a business without a Studio site | **No.** Sources belong to a showroom, one per section | `migrate10.js` |
| Feed card with tabs and item tiles | **Built** | `components/feed/BusinessSpotlight.tsx`, `lib/spotlightTiles.ts` |
| Enterprise plan | **Contact form only.** In code it is the `pro` tier, so nothing can tell an Enterprise business from Pro | `ENTERPRISE_PLAN` in `backend/lib/subscriptionPlans.ts` |
| Business API keys and webhooks | **Off and unfinished** | flag `business_integrations` |

> **Decided (owner, 22 Dec 2026):** Premium was sold with "external API data
> sources", but a visitor never sees that data. It belongs to **Enterprise
> (custom) only**, listed there as "coming soon, not included yet"
> ([Terms §4.1](../legal/TERMS_OF_SERVICE.md)) until phase C0 finishes it.

## 4. The company's journey

1. **Apply.** Business profile, company details, a representative's proof of authority.
2. **Agree.** Enterprise terms, number of endpoints, price. An admin turns it on.
3. **Prove the domain.** A DNS TXT record, a file or a meta tag, as
   [Pinterest](https://help.pinterest.com/en/business/article/claim-your-website) does. API and link addresses must be on a proven domain.
4. **Connect.** Paste the endpoint address and a read-only key, press "Test connection".
5. **Match fields.** We show a sample of their data; they pick which field is the name, price, image and link. If they follow our format, this step is automatic.
6. **Design.** Tab name, order, button word, cover, logo and colour, with a live preview of the real feed card.
7. **Send for review.** An admin checks identity, links, content and rights.
8. **Publish.** The card appears in the feed with the badge "Connected business".
9. **Monitor.** Status, last update, errors, views and clicks. Pause at any time.

A draft change never alters the live card until it is published. Changing the
domain, address or company name needs a new review.

## 5. The format we document

`GET https://api.company.example/nodbusiness/offers`

```json
{
  "version": "1",
  "updated_at": "2026-12-22T09:00:00Z",
  "items": [
    {
      "id": "ADD-DXB",
      "title": "Addis Ababa to Dubai",
      "description": "Return, economy",
      "image_url": "https://www.company.example/img/dubai.jpg",
      "price": "25000.00",
      "currency": "ETB",
      "price_type": "from",
      "availability": "in_stock",
      "url": "https://www.company.example/book?route=ADD-DXB",
      "valid_until": "2026-12-31T21:00:00Z"
    }
  ]
}
```

| Field | Needed | Rule |
|---|---|---|
| `id` | Yes | Stable, unique in the endpoint, 50 characters or fewer |
| `title` | Yes | 150 characters or fewer, plain text |
| `url` | Yes | `https`, on a proven domain |
| `image_url` | Yes, except services | `https` |
| `price`, `currency` | Yes, or `price_type: "quote"` | Decimal text; ISO 4217 code |
| `price_type` | No | `fixed` (default), `from`, `quote` or `free` |
| `availability` | No | `in_stock`, `out_of_stock` or `preorder` |
| `description`, `valid_until` | No | Expired items disappear by themselves |

The names follow Google's
[product data specification](https://support.google.com/merchants/answer/7052112)
closely, so a shop that already has such a feed has little to change.

Proposed limits: `GET` only, JSON, 10 seconds, 1 MB, 200 items read per
endpoint, 12 shown per tab. HTML in text is removed. An invalid item is skipped
and reported; the others still show.

**Live search** (type a route and date, get prices) is different: it calls the
company once per visitor and cannot be cached well. It is phase C4.

## 6. How it works

```
 Company API ◀── refresh job (on a schedule, key stays on our server)
                   │ check address → fetch → validate → match fields
                   ▼
            connection_items (last good copy, PostgreSQL)
                   │
 Feed / business page ◀── our API reads only this copy
```

1. **The feed never calls a company.** A background job refreshes the copy, so
   10,000 visitors cause no extra calls and a slow company cannot slow the feed.
   (Today's gateway fetches when a visitor asks; that part is not reused.)
2. **The card is the normal card.** A connected company is a row in
   `businesses`, which `GET /api/feed/businesses` already lists. We add its
   items as tiles with an outside link and "Updated 10 minutes ago".
3. **When their API fails:** keep the last good items up to a limit the company
   picks (default 24 hours, shorter for fares), then hide that tab. If no tab is
   left, the normal business card remains. The feed never shows an error.
4. **Leaving us is clear.** Buttons carry an outside-link icon and open the
   company's site in a new tab. Orders, payment and support happen there.

### Data (new tables; existing ones stay unchanged)

| Table | Holds |
|---|---|
| `business_connections` | Business, proven domain, status (`draft`, `in_review`, `live`, `paused`, `suspended`), agreed endpoint count, fastest refresh allowed |
| `connection_endpoints` | Name, type, address, encrypted key, field matches, refresh time, live and draft versions |
| `connection_items` | Last good items, one row each, unique by endpoint and `id` |
| `connection_checks` | Result of each refresh; details 30 days, then daily totals |
| `connection_reviews` | Admin decisions and reasons |

New tables are proposed because `external_data_sources` belongs to a showroom
and allows one source per section. The tested parts (encryption, field
matching, address check, circuit breaker) are shared as functions.

## 7. Screens

| Who | Screen |
|---|---|
| Company | Overview (status, endpoints used of agreed), Connect, Match fields, Design and preview, Monitor, Results |
| Admin | Applications, review queue, all connections with health, suspend with a reason |
| Public | Developer documentation; "Connect your existing website" page |

Roles for a company team (manager, developer, viewer) need team accounts; see §13.

## 8. Developer documentation to write

1. What you get, with a picture of the card
2. Quick start: return this JSON, test it, publish
3. Field reference and a JSON Schema to check against
4. Keys: use one that can only read this list; how to change it
5. Refresh times, caching and what happens when you are down
6. Errors: each message, its cause and the fix
7. Samples in Node.js, PHP, Python and C#
8. Checklist before review, content rules, support contact
9. Version policy: a change that breaks integrations gets a new version and a long notice

## 9. What each side can expect

| We provide | The company provides |
|---|---|
| Documentation, test mode, sample data | A signed agreement and proof of authority |
| No-code matching, design and preview | A read-only `https` endpoint and a limited key |
| Safe key storage, refresh and last good copy | Correct prices and the right to use photos and logos |
| Alerts when the connection breaks | A technical contact who answers |
| Views, clicks and top items | Orders, refunds and support on their own site |
| Reasons and an appeal if we suspend it | Notice before changing their API |

We monitor the **connection and the card**, not their whole website, and we
never receive their customers' data.

## 10. Security, privacy and abuse

| Risk | Rule |
|---|---|
| Our server is tricked into calling an internal address (SSRF) | Keep `ssrfValidator.ts`, and **connect to the exact IP that was checked**. Today the name is looked up again at fetch time, which leaves a DNS-rebinding gap; [OWASP](https://owasp.org/Top10/2021/A10_2021-Server-Side_Request_Forgery_%28SSRF%29/) warns about this. Redirects stay refused. |
| Huge or slow answers | Add a size limit; the current gateway has a time limit only |
| Harmful text or links | Plain text only; `https` links on proven domains; checked at each refresh |
| Good at review, bad later | Rules run at each refresh; large changes are flagged to admins; users can report |
| Someone pretends to be a brand or ministry | Proven domain **and** proof of authority **and** admin approval |
| Stolen key | Encrypted, never shown again, never logged, replaceable; we ask for read-only keys |
| Wrong or old price | Show the update time; "from" prices; expiry; the company's site has the final price |
| Personal data | Refuse endpoints about people. Clicks are counted without names. A lawyer checks Proclamation 1321/2024 |
| Visitor's IP reaches the company through images | Copy images to our storage, or serve them through our image route, if the agreement allows it |
| Banned goods or claims | The same content rules, reports, takedown and appeals as Studio businesses |

The badge says **"Connected business"**. It must not suggest that we guarantee
the company, and stays separate from the verified badge.

## 11. Pricing model

Prices are the owner's decision. Proposed shape:

**Enterprise base + agreed number of endpoints + fastest refresh time**

| Part | Why |
|---|---|
| Endpoints | Easy to understand; each one is a selling point |
| Refresh time (for example 60, 15 or 5 minutes) | This is what costs us. One endpoint every 5 minutes is about 8,640 calls in 30 days; every hour is 720 |
| Not views or clicks | Hard to predict for the company |

Pricing by connection is a known model:
[Merge](https://www.merge.dev/pricing/unified) charges per linked account.

At the agreed number, adding another endpoint is refused with a clear message;
live ones continue. When the plan ends, the same grace period as other paid
businesses applies, then the card is hidden and the setup is kept.

Free first: the refresh job uses the PostgreSQL, Redis and queue we already
run. Before launch, check its calls against the free limits of those services.

## 12. Phases

| Phase | What | Size | Done when |
|---|---|---|---|
| **C0. Close today's gap** | IP pinning, size limit and check-record clean-up in the gateway. Then make external data appear on published sites, and add an Enterprise level an admin turns on for a company | M | A test proves a visitor sees the data, and rebinding is blocked |
| **C1. Pilot** | Tables, Enterprise switch per business, domain proof, connect, match, preview, review, refresh job, feed card, basic monitoring, documentation. Flag `connected_businesses`, off | L | One friendly company runs 2 endpoints for 30 days and the feed stays up when its API is switched off |
| **C2. Self-service** | Alerts, results, connected business page, limits by agreement, admin health list | M | A new company goes live with the documentation alone |
| **C3. Instant updates** | The company tells us about a change with a signed message (needs B0) | M | A price change shows within a minute |
| **C4. Live search, then booking** | Search inside the card; booking and payment only by separate agreement | L | Decided per partner |

**Tests:** field and limit checks; address attacks including rebinding and
redirects; one business cannot read another's connection; keys never in answers
or logs; slow, failing, huge and invalid APIs against a fake company server;
feed speed with 100 connections; keyboard and screen-reader use of every screen.

**Watch in production:** refresh success rate, age of each copy, queue delay,
feed response time. Alert when a live endpoint fails for an hour.

**Turn it off:** the flag hides connected items and stops the job; the business
cards and all setup remain.

## 13. Questions for the owner

| # | Question | Recommendation |
|---|---|---|
| 1 | Finish Premium's external data, or list it as "coming soon"? | **Answered 22 Dec 2026:** "coming soon", and it is not a Premium feature; see question 2 |
| 2 | Is this Enterprise only? | **Answered 22 Dec 2026:** yes, Enterprise (custom) only |
| 3 | Prices, endpoint count and refresh times? | Agree by contract for the pilot, set a list price after it |
| 4 | Where do customers order? | On the company's site until C4 |
| 5 | Who may be the first pilot company? | One you know, with its own developer, not an airline or ministry |
| 6 | Do ministries pay? | Decide per agreement; the technical steps are the same |
| 7 | Do connected cards get a better place in the feed? | No. A paid place would need an "Ad" label |
| 8 | May companies show items without an API (typed or CSV)? | Yes, as a later low-cost option |
| 9 | Several people per company account? | One manager in the pilot, roles in C2 |
| 10 | Which support times do we promise? | None in the pilot beyond "best effort"; a lawyer reviews the agreement |

## 14. Options rejected

- **Show the live site in a frame:** most sites forbid it, and login and checkout can break.
- **Copy the site's HTML or read prices by scraping:** copyright, wrong prices, breaks often.
- **The visitor's browser calls the company:** exposes the key and the visitor's IP.
- **Only an API that companies push to:** more work for them and our keys and webhooks are unfinished; added in C3.
- **List famous brands without their agreement:** suggests a partnership that does not exist.
