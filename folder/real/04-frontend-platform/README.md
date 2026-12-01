# Frontend platform: Next.js 16 on Vercel Enterprise

## Purpose

This section decides where and how the `web` service (the Next.js App Router frontend in `frontend-next/`) runs and renders. The target is fast first paint on slow East African mobile links and stable behaviour through a sign-up spike.

## Decision

**Keep Next.js 16 and host it on Vercel Enterprise.** Functions are pinned to the same AWS region as the API, and media is kept off Vercel bandwidth. The rendering model is **static shells + Cache Components/PPR + tag revalidation**. Two prerequisite fixes apply: **fix the per-request nonce that forces every page dynamic**, and **stop proxying `/api/*` through the Next host**. The browser calls `api.nodbusiness.com` through Cloudflare → ALB directly.

Runner-up: **self-hosted Next.js on ECS Fargate** (standalone `next start`, or the OpenNext adapter) behind Cloudflare. Whether Vercel is used at all is **OPEN decision 4** and depends on the Enterprise quote.

## Why

**Vercel is first-party for Next.js, so App Router features arrive there first and run there without operating the cache layer yourself.** That covers ISR and the data cache, Cache Components/PPR, tag revalidation, image optimisation, skew protection, instant rollback, rolling releases, preview deployments and a built-in firewall. Vendor case studies report spike behaviour that matches this launch's needs. They are vendor-authored claims: KIKO Milano dropped three weeks of Black Friday infrastructure prep, Ramp kept 100% uptime through 100× surges, and Helly Hansen improved LCP by 30% ([Vercel: KIKO Milano](https://vercel.com/customers/how-kiko-milano-scales-for-black-friday); [Vercel: Ramp](https://vercel.com/blog/how-ramp-kept-100-uptime-through-100x-traffic-surges-on-vercel); [Vercel: Helly Hansen](https://vercel.com/blog/how-helly-hansen-migrated-to-vercel-and-drove-80-black-friday-growth)). Self-hosting is a credible runner-up. The official Next.js guide says a single `next start` process supports every feature, including Cache Components, provided a shared cache handler keeps instances consistent ([Next.js docs](https://www.nextjs.org/docs/app/guides/deploying-to-platforms)). The cost of self-hosting is owning that Redis cache handler, ISR invalidation fan-out, image optimisation and skew protection, all of which a small team would have to build and operate during launch.

**Rendering, not hosting, is the biggest performance lever.** The app's 252 client components and per-request nonce mean every page is server-rendered on every request, and the decision record confirms these pages "are no longer served from the CDN cache" ([project-brain/DECISIONS.md](../../../project-brain/DECISIONS.md)). Mobile LCP measured 3.2–4.0 s against a 2.5 s target ([international audit](../../../note/2026-11-05-international-audit/REPORT.md)). Ethiopia's median fixed speed is about 9 Mbps, with a ~149 ms median RTT ([DataReportal](https://datareportal.com/reports/digital-2025-ethiopia); [SpeedOf.me](https://speedof.me/internet-speed/ethiopia)). On such links, a CDN-served static shell with streamed dynamic holes beats any region choice.

**Removing the `/api` rewrite halves frontend load and removes a hop.** Today every API call transits the Next host ([frontend-next/next.config.ts](../../../frontend-next/next.config.ts)). That bills the call twice on a per-invocation platform and adds latency. Calling `api.nodbusiness.com` directly puts API traffic on Cloudflare → ALB, where the WAF, bot rules and rate limits already live. The original reason for the rewrite was that private browsing blocks cross-site refresh cookies. That reason disappears when the API is a **same-site subdomain** of `nodbusiness.com` with cookies scoped to the parent domain.

## Alternatives considered and why rejected

**Self-hosted Next.js on ECS Fargate (runner-up):** it puts SSR in the same VPC as the API (sub-millisecond RSC fetches), uses one vendor and one IAM model, and has the lowest egress cost. It becomes the winner if the Vercel quote, African bandwidth rates, data-processing terms or private-networking terms prove unfavourable. Next.js 16.2 shipped a stable Adapter API built with OpenNext, Netlify, Cloudflare, AWS Amplify and Google Cloud. In March 2026 the AWS and Cloudflare adapters were still "in active development", so their maturity needs verification ([Next.js across platforms](https://nextjs.org/nextjs-across-platforms)). **Cloudflare Workers via OpenNext:** it has the best African edge footprint, but Workers is not full Node, SSR would sit far from Postgres, and the adapter's maturity is unverified, so it ranks third. **Netlify:** viable, with no differentiator over Vercel for Next.js ([Netlify blog](https://www.netlify.com/blog/the-next-js-adapter-api-just-shipped-here-s-what-comes-next)). **AWS Amplify Hosting:** it has historically lagged on Next.js features (not verified this cycle).

## Configuration baseline

| Area | Baseline |
|---|---|
| Plan | Vercel Enterprise (quote required): SSO, audit logs, SLA, firewall/attack mode, rolling releases, private connectivity to AWS if offered (verify the current product name and price) |
| Function region | Pinned to the AWS primary region (e.g. `fra1` for eu-central-1, or the closest Vercel region to the chosen primary); one region, not global, because every SSR fetch hits the API |
| Edge in front | Cloudflare for DNS and WAF on `nodbusiness.com` in the proxy mode Vercel supports (verify Vercel's current guidance to avoid double-CDN cache conflicts); alternatively Cloudflare on `api.`/`rt.`/`media.` only and Vercel's firewall on the apex |
| Rendering: public | Storefronts (`showroom/[slug]`), products, merchant profiles, landing, category pages: static shell + `use cache` + `cacheTag(merchantId/productId)`; `revalidateTag` called from the API on merchant edits (through a signed webhook); anonymous HTML served from the CDN |
| Rendering: personalised | Cart count, auth state, recommendations: dynamic holes in the PPR shell or client fetch; never cached at the CDN |
| Rendering: authenticated | Merchant builder, orders, chat, admin: dynamic or client-rendered; `Cache-Control: private, no-store` |
| Feeds | SSR the first page for LCP and SEO, then paginate client-side from the API |
| CSP | Replace the per-request nonce on public routes with hash-based or `strict-dynamic` CSP compatible with static output; keep nonces only on fully dynamic routes; keep CSP + SRI on checkout-embedding pages (PCI SAQ A script criterion, [12](../12-payments-infrastructure/README.md)) |
| `proxy.ts` | Keep it minimal: auth-hint routing only. Move the per-request `checkPublicResource` backend lookup out of the hot path (static `notFound()` with tag revalidation instead) |
| API access | `NEXT_PUBLIC_API_BASE_URL` = `https://api.nodbusiness.com`; refresh cookie `Domain=.nodbusiness.com; Secure; HttpOnly; SameSite=Lax`; CORS allow-list of first-party origins with credentials |
| Images | `next/image` with a Cloudflare Images loader (AVIF/WebP, width-bounded variants); `remotePatterns` restricted to `media.nodbusiness.com` and owned hosts; no media through Vercel bandwidth |
| Performance budgets (proposal) | ≤ 170 KB compressed critical JS per initial route; ≤ 1 MB first-load page weight; LCP image ≤ 100 KB AVIF; Latin + Ethiopic font subsets, self-hosted; no autoplay video; honour `Save-Data` |
| Offline | Keep and extend the service worker ([frontend-next/public/sw.js](../../../frontend-next/public/sw.js)): cache the app shell and recently viewed listings, queue cart and message drafts for shutdown and poor-signal conditions |
| Geo | Read `CF-IPCountry` (or the Vercel header while on Vercel) behind one helper, replacing the hard dependency in [frontend-next/app/geo/country/route.ts](../../../frontend-next/app/geo/country/route.ts) |
| Node | Pin the Node version in the repo (`engines` in `frontend-next/package.json`) instead of a dashboard setting; 22 LTS now, 24 LTS when CI and runtime align |
| Errors and RUM | `@sentry/nextjs` installed and initialised; `web-vitals` RUM to Datadog, segmented by country and ASN ([15](../15-observability-sre/README.md)) |

## What changes from the current empire-x app

The current app runs on Vercel **Hobby**, which prohibits commercial use ([docs/infrastructure/CLOUD_PROVIDERS.md](../../../docs/infrastructure/CLOUD_PROVIDERS.md)), with no `vercel.json` and a CLI deploy from [.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml). The concrete changes: remove the `/api/:path*` rewrite and move the refresh cookie to the parent domain ([frontend-next/next.config.ts](../../../frontend-next/next.config.ts)); rework the nonce in [frontend-next/proxy.ts](../../../frontend-next/proxy.ts) so that 52 public pages can be static or PPR again; restrict `remotePatterns`; add `@sentry/nextjs` (TD-011, [frontend-next/lib/sentry.ts](../../../frontend-next/lib/sentry.ts)); remove the ~1 MB intro video from every page; replace the Vercel-specific geo route; and move the client-IP signing in [frontend-next/lib/clientIpForwarding.ts](../../../frontend-next/lib/clientIpForwarding.ts) to Cloudflare's client-IP header, verified at the API. Per [frontend-next/AGENTS.md](../../../frontend-next/AGENTS.md), the installed Next.js 16 documentation must be read before these edits.

## Open decisions and risks

**OPEN decision 4, Vercel Enterprise vs self-hosted:** decide on the quote. The deciding terms are private connectivity to AWS, function-region availability near the chosen primary, African bandwidth rates (not retrieved) and data-processing terms for EU and Ethiopian users. **OPEN decision 5, edge vendor:** this affects the proxy arrangement in front of Vercel. Risks: double CDN layers can serve stale or uncacheable responses if cache rules conflict; and the move from the rewrite to a direct API needs a careful cookie migration so existing sessions survive (covered in [19](../19-migration-from-prototype/README.md)).

## Cost pointer

Indicative (verify before budget approval): **Vercel Enterprise is quote required.** For reference, Pro is $20/month per deploying seat including $20 of usage, with overage from **$0.15/GB** Fast Data Transfer and **$2 per million** Edge Requests, region-dependent, and Active CPU at about $0.128/hour (third-party figure) ([Vercel Pro docs](https://vercel.com/docs/plans/pro-plan); [Vercel pricing](https://vercel.com/pricing); [Schematic](https://schematichq.com/blog/vercel-pricing)). At those rates, media must never flow through Vercel. Self-hosted runner-up: about 12 vCPU of Fargate ARM for `web` is about **$284/month in vCPU** at us-east-1 rates, before memory, regional uplift and the Valkey cache handler ([Cloudburn](https://cloudburn.io/blog/aws-fargate-pricing)). Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 02, Q3](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [note 01 §1, §5](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); [note 05, performance techniques](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md). Vercel case studies are vendor-authored; Vercel overage figures are "starting at" list prices and the Active CPU rate is third-party. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
