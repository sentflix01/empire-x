# Connected businesses plan: companies that already have a website or system

Last updated: 2027-01-02

> **Status: planned, not built.** The owner asked for this plan on 22 Dec 2026
> and accepted it as the direction on 24 Dec 2026. Nothing is built until there
> is a pilot company. On 2 Jan 2027 it was checked against the code again and
> §12 became a step-by-step **build plan**. What that update added is
> **Proposed (owner to confirm)**; see §13, questions 11 to 15.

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

### What our code already has (checked again 2 Jan 2027)

| Piece | State | Where |
|---|---|---|
| Call an outside API with a stored key | **Built** (none, bearer, header or query key); key encrypted | `backend/services/proxyGateway.ts`, `credentialEncryption.ts` |
| Match their fields to ours | **Built** for text paths such as `data.name` | `applyMappings`, `components/showroom/FieldMapperPanel.tsx` |
| Cache, last good data for 7 days, stop calling after 5 failures | **Built**, but the copy is in Redis, which is optional here, and the failure count is lost at a restart | `proxyGateway.ts` |
| Connect only to the address that was checked, refuse redirects, size limit (2 MiB), one 10-second deadline | **Built** (14 Dec 2026). It returns text only, so it cannot fetch a picture yet | `backend/services/safeHttp.ts` |
| A job every 15 minutes that never runs twice at once | **Built** | `backend/routes/internalJobs.ts`, `.github/workflows/scheduled-jobs.yml` |
| Health record of each call | **Built**, never cleaned up | `external_health_records` (`backend/db/migrate10.js`) |
| **Visitors see the data** | **No.** Only the Studio field-mapping preview calls `/api/proxy`. Published sites and feed cards never load it. | search for `api/proxy` in `frontend-next/` |
| Belongs to a business without a Studio site | **No.** Sources belong to a showroom, one per section | `migrate10.js` |
| Feed card with tabs and item tiles | **Built** | `components/feed/BusinessSpotlight.tsx`, `lib/spotlightTiles.ts` |
| Enterprise switch | **Built** (23 Dec 2026). An admin sets the last day of the agreement. On that day the whole paid plan ends, as Pro does | `backend/lib/enterprise.ts`, `enterprise_until` |
| Enterprise switch opens external data | **No.** `external_data_sources` is open to no plan, so only an admin can add a source | `FEATURE_MIN_TIER` in `backend/lib/subscriptionPlans.ts` |
| Proof that a company owns a domain | **No** | searched for `resolveTxt` in `backend/` |
| Feed tile with a link to another website | **No.** A tile links to our product page or opens our order window | `frontend-next/lib/spotlightTiles.ts` |
| Business API keys and webhooks | **Off and unfinished** | flag `business_integrations` |

> **Decided (owner, 22 Dec 2026):** Premium was sold with "external API data
> sources", but a visitor never sees that data. It belongs to **Enterprise
> (custom) only**, listed there as "coming soon, not included yet"
> ([Terms §4.1](../legal/TERMS_OF_SERVICE.md)) until the pilot in §12 is done.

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
endpoint, 12 shown per tab on the card, up to 200 on the company's page. HTML in text is removed. An invalid item is skipped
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

Rules in the database: one connection per business; an endpoint belongs to one
connection; `(endpoint, item id)` is unique; deleting the business deletes all
five. They must also be added to account deletion, the data download and the
deletion check (`backend/lib/accountData.ts`, `deletedAccountsCount.ts`).

**One refresh, step by step:**

1. Every 15 minutes the job takes the endpoints that are due, at most 5 at once.
2. It asks only for what changed (`If-None-Match`), so an unchanged list costs almost nothing.
3. It checks the whole answer first, then replaces the items in one transaction. Visitors never see half a list.
4. If the answer is empty, or has less than half of the earlier items, the old copy stays and the company is asked "Is this right?".
5. A failure waits longer each time (15, 30, 60 minutes, then every 6 hours). The wait is stored in the database, so a restart does not reset it.

New tables are proposed because `external_data_sources` belongs to a showroom
and allows one source per section. The tested parts (encryption, field
matching, address check) are shared as functions.

**Proposed 2 Jan 2027, one system instead of two:** the old per-section sources
in Studio are kept for admins but not developed further. A company that also
has a Nodbusiness website gets one new section, "From your system", which reads
the same `connection_items`. So data is fetched once and shown in two places.
The public address `/api/proxy`, which calls the outside API when a visitor
asks, is not used for visitors.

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
| Our server is tricked into calling an internal address (SSRF) | **Done:** `safeHttp.ts` connects only to the exact IP that was checked and refuses redirects, as [OWASP](https://api-security.owasp.org/editions/2023/en/0xaa-unsafe-consumption-of-apis) advises. Every call and every picture must go through it |
| Huge or slow answers | **Done** for text (2 MiB, 10 seconds). Use 1 MB here, and a limit for pictures |
| Domain is lost or sold after approval | Check the DNS record again every day. After 7 days without it, pause and tell the company |
| Someone proves a shared ending such as `com.et` or `gov.et` | Refuse public endings; accept only a domain below them |
| Harmful text or links | Plain text only; `https` links on proven domains; checked at each refresh |
| Good at review, bad later | Rules run at each refresh; large changes are flagged to admins; users can report |
| Someone pretends to be a brand or ministry | Proven domain **and** proof of authority **and** admin approval |
| Stolen key | Encrypted, never shown again, never logged, replaceable; we ask for read-only keys |
| Wrong or old price | Show the update time; "from" prices; expiry; the company's site has the final price |
| Personal data | Refuse endpoints about people. Clicks are counted without names. A lawyer checks Proclamation 1321/2024 |
| Visitor's IP reaches the company through images | Copy the pictures we show to our storage, made smaller and re-encoded. The agreement must allow it. Delete them when the item or the connection goes |
| Papers that prove authority hold personal data | The admin checks them and records who, when and what kind. We do not store a copy of an ID |
| Banned goods or claims | The same content rules, reports, takedown and appeals as Studio businesses |

The badge says **"Connected business"**. It must not suggest that we guarantee
the company, and stays separate from the verified badge.

## 11. Pricing model

Prices are the owner's decision. Proposed shape:

**Enterprise base + agreed number of endpoints + fastest refresh time**

| Part | Why |
|---|---|
| Endpoints | Easy to understand; each one is a selling point |
| Refresh time: every 60 minutes, or every 15 minutes for a higher price | This is what costs us. One endpoint every 15 minutes is 2,880 calls in 30 days; every hour is 720 |
| Not views or clicks | Hard to predict for the company |

Pricing by connection is a known model:
[Merge](https://www.merge.dev/pricing/unified) charges per linked account.

At the agreed number, adding another endpoint is refused with a clear message;
live ones continue. When the plan ends, the same grace period as other paid
businesses applies, then the card is hidden and the setup is kept.

**Why not every 5 minutes** (changed 2 Jan 2027): our free job runs every 15
minutes, and [Meta](https://developers.facebook.com/documentation/ads-commerce/catalog/guides/scheduled-feeds)
reads a shop's scheduled list once an hour at most. Faster changes belong to
phase C3, where the company tells us.

Free first: the refresh uses the PostgreSQL and the 15-minute job we already
run, so no new service and no extra GitHub minutes. The free server is small
(0.1 CPU) and free jobs can start late, so the free setup is for the pilot and
about 20 endpoints (an estimate, to be measured in step 3). The production
clone needs the paid server already listed in
[DEPLOYMENT.md](../operations/DEPLOYMENT.md).

## 12. Build plan

| Phase | What | State |
|---|---|---|
| **C0. Close the gaps** | Safe address, size limit, Enterprise switch | **Done** in December 2026, except cleaning old check records (now step 3) |
| **C1. Pilot** | Steps 1 to 7 below | Waits for a pilot company, except step 1 |
| **C2. Self-service** | Alerts, team roles, results, admin health list | After the pilot |
| **C3. Instant updates** | The company tells us about a change with a signed message (needs B0) | After C2 |
| **C4. Live search, then booking** | Search inside the card; booking and payment only by separate agreement | Decided per partner |

### The pilot in seven steps

Each step is its own pull request, tested before the next one starts. All of it
is behind the switch `connected_businesses`, which is off.

| Step | What is built | Size | Done when |
|---|---|---|---|
| **1. Guide** | The developer guide (§8), the JSON Schema, a sample answer and a one-page offer to send to companies | S | A developer who does not know us can write a correct list from the guide alone |
| **2. Foundation** | The five tables, deletion and data download, the check "has a running Enterprise agreement", number of endpoints in the agreement | M | A Pro business is refused, an Enterprise one is accepted, and deleting the business leaves nothing |
| **3. Connect and refresh** | Domain proof, add an endpoint, test it, match fields, the 15-minute refresh, clean-up of old checks | L | A test company server that is slow, down, huge, wrong or hostile never breaks a page or loses the last good copy |
| **4. Company screens** | Connect, match fields, design and preview, status. In My business, English and Amharic, phone and computer | L | A person without code skills goes from "endpoint ready" to "sent for review" alone |
| **5. Review** | Admin queue: approve, send back with a reason, suspend; every decision in the audit log | M | Nothing reaches visitors without an approval; changing the domain or address needs a new one |
| **6. Show it** | Tabs on the feed card, a full list on the business page, the section "From your system" on a website, pictures, outside-link button, "Updated 10 minutes ago", badge | M | Visitors see it with the company's API switched off; no call goes from a visitor to the company |
| **7. Pilot** | Switch on for one company; watch for 30 days | M | See the pass marks below |

**Pass marks for the pilot (proposed):** 2 endpoints for 30 days; 98% of
refreshes work, not counting times the company's own API is down; no wrong price
reported that came from us; the feed is not slower than before. Uber Eats uses
98% for three days
[before more shops may join](https://developer.uber.com/docs/eats/guides/going-live).

**Domain proof (proposed):** a DNS TXT record named
`_nodbusiness-challenge.company.example` with a random code made for that
company. The code must be used within 7 days; the record stays, and is checked
daily. The name follows the
[IETF draft on domain validation](https://datatracker.ietf.org/doc/html/draft-ietf-dnsop-domain-verification-techniques-12)
(a draft, not yet a standard). For companies that cannot change DNS, a file on
the website is the second way.

**When the agreement ends:** the paid plan ends with it and the normal plan
rules apply; if an admin ends it early, the paid Pro time stays. The connected tabs are hidden the same day and the refresh stops. The
setup is kept for 90 days (proposed), then the keys and items are deleted.

**Turn on for visitors only after:** the pilot passes, a lawyer has read the
company agreement and the Terms, and "External API data sources" can move from
"coming soon" to a listed feature.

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
| 3 | Prices and endpoint count? | Agree by contract for the pilot, set a list price after it |
| 4 | Where do customers order? | On the company's site until C4 |
| 5 | Who may be the first pilot company? | One you know, with its own developer, not an airline or ministry |
| 6 | Do ministries pay? | Decide per agreement; the technical steps are the same |
| 7 | Do connected cards get a better place in the feed? | No. A paid place would need an "Ad" label |
| 8 | May companies show items without an API (typed or CSV)? | Yes, as a later low-cost option |
| 9 | Several people per company account? | One manager in the pilot, roles in C2 |
| 10 | Which support times do we promise? | None in the pilot beyond "best effort"; a lawyer reviews the agreement |
| 11 | Start before there is a pilot company? | Only step 1, the guide. It helps you find a company and costs nothing to keep. Building steps 2 to 7 without a real company risks building the wrong thing |
| 12 | Refresh every 60 minutes, 15 at the fastest? | Yes; see §11 |
| 13 | One system for the feed and websites, and stop developing the old Studio sources? | Yes; nothing is deleted |
| 14 | Keep the setup 90 days after the agreement ends? | Yes; a lawyer confirms |
| 15 | Which companies to ask first? | A shop, hotel, tour company or cinema with its own developer and prices that change daily, not every minute |

## 14. Options rejected

- **Show the live site in a frame:** most sites forbid it, and login and checkout can break.
- **Copy the site's HTML or read prices by scraping:** copyright, wrong prices, breaks often.
- **The visitor's browser calls the company:** exposes the key and the visitor's IP.
- **Only an API that companies push to:** more work for them and our keys and webhooks are unfinished; added in C3.
- **List famous brands without their agreement:** suggests a partnership that does not exist.
