# Storage, media and CDN: R2 with zero egress

## Purpose

This section decides where user-generated files live (product photos, posts, stories, short video, receipts and private documents), how they get there, how they are checked, and how they reach users quickly on slow mobile networks without bandwidth bills that grow with every view.

## Decision

The media stack is:

- **Cloudflare R2** for object storage, with zero egress fees.
- **Presigned direct-to-storage uploads**, with no in-memory Multer buffering.
- **Cloudflare Images** for resizing and AVIF/WebP delivery.
- **Cloudflare Stream** for video.
- **Malware scanning on upload**, through a quarantine → scan → promote pipeline.

**The auto-created public bucket is removed.** Runners-up: **S3 + CloudFront** for storage and CDN; **Mux** for video.

## Why

**Media is the largest bandwidth line in social commerce, and R2 makes it free to serve.** R2 Standard costs **$0.015/GB-month** with **Class A (writes) at $4.50 per million**, **Class B (reads) at $0.36 per million** and **free egress** ([flarelog](https://flarelog.dev/cloudflare-r2-pricing); [Upstash KB](https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills)). Vercel bills data transfer from $0.15/GB ([Vercel pricing](https://vercel.com/pricing)). Serving hundreds of terabytes of images from a metered origin would cost many times more than storing them. R2 sits behind the same Cloudflare network that is closest to Ethiopia's Djibouti gateway, and R2 already appears in the app's ADR-009 and storage code ([docs/architecture/ADR.md](../../../docs/architecture/ADR.md); [backend/middleware/upload.ts](../../../backend/middleware/upload.ts)).

**Presigned uploads decouple upload concurrency from API memory.** Today Multer buffers whole files in Node RAM when cloud storage is configured, up to 10 files of 10 MB per request ([backend/middleware/upload.ts](../../../backend/middleware/upload.ts)). During a sign-up spike, profile and product photo uploads would drive `api` memory directly. With presigned PUTs, the API only authorises and signs, and the bytes go straight to R2.

**Right-sized images matter more for the Ethiopian user than any server setting.** Files are stored as-is today, with no resize pipeline (TD-009). Mobile LCP is 3.2–4.0 s ([international audit](../../../note/2026-11-05-international-audit/REPORT.md)). Ethiopia's median fixed speed is about 9 Mbps ([DataReportal](https://datareportal.com/reports/digital-2025-ethiopia)). Cloudflare Images produces width-bounded AVIF/WebP variants at the edge, which is the single most effective LCP fix for product-heavy pages.

**Video delivery, not storage, drives the video bill.** Stream charges **$5 per 1,000 minutes stored** and **$1 per 1,000 minutes delivered**, with encoding included ([Kanopy Labs](https://kanopylabs.com/blog/mux-vs-cloudflare-stream-vs-aws-ivs)). Clip length and resolution caps are therefore product controls as much as cost controls.

**Scanning belongs in the pipeline, not in the request.** The threat model records no malware or CSAM scanning, and video is not content-sniffed ([docs/architecture/THREAT_MODEL.md](../../../docs/architecture/THREAT_MODEL.md)). A quarantine bucket means nothing reaches a public URL until it passes.

## Alternatives considered and why rejected

**S3 + CloudFront (runner-up):** a single AWS vendor, with GuardDuty Malware Protection for S3 available, flat-rate CloudFront plans (Premium $1,000/month for 500M requests and 50 TB), and PoPs in Nairobi, Lagos and Cairo ([AWS What's New 2025-11](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans); [CloudFront features](https://aws.amazon.com/cloudfront/features/)). It becomes the winner if CloudFront wins OPEN decision 5. S3 stays in the design for database backups and AWS Backup vaults. **Mux (video runner-up):** more mature analytics and DRM, and possibly cheaper delivery per minute on paper (about $0.0008/min after 100K free minutes in one source; sources conflict) ([Leanopstech](https://leanopstech.com/blog/mux-vs-cloudflare-stream-vs-cloudfront-2026/)). **Supabase Storage** (the prototype's preferred store): not suited to production scale, and outside the chosen network. **Next.js image optimisation on Vercel:** usable, but it bills on Vercel and today allows any remote host. **imgix / AWS MediaConvert:** not priced in research; no advantage shown.

## Configuration baseline

| Area | Baseline |
|---|---|
| Buckets | `quarantine` (private; lifecycle delete after 24 h); `media-public` (served only via `media.nodbusiness.com`, never `r2.dev`); `media-private` (receipts, KYC/trader documents, private files; access only via short-lived signed URLs from the API, 5–15 min). Created by Terraform only; separate buckets per environment; R2 jurisdiction/location hint matched to the residency decision (verify available R2 jurisdictions) |
| Credentials | Scoped R2 API tokens per bucket and per role (API: sign only; worker: read quarantine, write public/private); names only in config (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`), values in Secrets Manager |
| Upload flow | 1) Client asks the API for an upload slot (auth, quota and tier checks, declared type and size). 2) API returns a presigned PUT to `quarantine/{uuid}` with signed `Content-Type` and `Content-Length`, valid 5 min. 3) Client uploads directly. 4) An R2 event notification (or client "complete" call) enqueues a `media` job |
| Scan and process (worker) | Magic-byte sniff for **all** types including video; size and dimension limits; AV scan (ClamAV in a worker image with signatures updated hourly, or a managed scanner); strip EXIF/GPS; perceptual hash for moderation and known-abuse matching; images → Cloudflare Images upload; video → Cloudflare Stream; promote to `media-public` or `media-private`; write an outbox event; reject → delete and notify |
| Limits | Images ≤ 10 MB; PDFs ≤ 10 MB; video ≤ 60 s and ≤ 1080p at launch (product decision); per-user upload rate limits in Valkey |
| Image delivery | Cloudflare Images variants (e.g. 160, 320, 640, 1080 px widths), `format=auto` (AVIF → WebP → JPEG), quality ~75; `next/image` custom loader; Save-Data → smallest variant + blur placeholder |
| Video delivery | Stream HLS/DASH with adaptive bitrate; no autoplay on data-saver; signed playback URLs for non-public video; direct creator uploads (tus) for large files |
| Cache | Content-addressed keys; `Cache-Control: public, max-age=31536000, immutable` on public media; Tiered Cache on; private media `no-store` |
| Maps | Vector tiles from MapTiler or self-hosted OSM (e.g. a PMTiles archive in R2 behind the CDN); public `tile.openstreetmap.org` removed from production |
| Data protection | R2 versioning or a replication job to S3 in the DR region for `media-private` (Tier 1 in [17](../17-backup-dr/README.md)); deletion propagation on account erasure (GDPR/PDP) through the outbox |

## What changes from the current empire-x app

The changes in code and configuration:

- Replace Multer memory storage and the Supabase/R2 provider order with presigned flows ([backend/middleware/upload.ts](../../../backend/middleware/upload.ts); [backend/routes/upload.ts](../../../backend/routes/upload.ts)).
- Move private documents and receipts from private Supabase buckets to `media-private`, keeping the short-lived signed-URL model ([backend/lib/privateFiles.ts](../../../backend/lib/privateFiles.ts)).
- **Delete the startup code that auto-creates a public Supabase bucket** ([backend/index.ts](../../../backend/index.ts)).
- Stop serving `/uploads` and `private-uploads` from local disk.
- Restrict `remotePatterns` in [frontend-next/next.config.ts](../../../frontend-next/next.config.ts) to `media.nodbusiness.com`.
- Remove the ~1 MB intro video from every page.
- Replace the public OSM tile URLs in [frontend-next/components/map/HomeMapTab.tsx](../../../frontend-next/components/map/HomeMapTab.tsx) and related map components.

Which store is live today (Supabase Storage or R2) conflicts in the docs and must be checked before migrating objects ([19](../19-migration-from-prototype/README.md)).

## Open decisions and risks

The design depends on OPEN decision 5 (Cloudflare vs CloudFront; S3 + CloudFront is the fallback). OPEN decision 2 (Ethiopian residency) may require private documents of Ethiopian users, such as KYC and receipts, to be stored in-country. Public product media is lower risk. Risks:

- Cloudflare Images, managed malware-scanning and S3 egress prices were not retrieved.
- Cloudflare's Addis Ababa PoP is unconfirmed.
- CSAM detection obligations and tooling need confirmation with counsel ([14](../14-compliance-data-residency/README.md)).
- R2 event notifications and presigned-URL constraints (for example, enforcing content length) must be verified in a spike before launch.

## Cost pointer

Indicative 1M+ DAU model (verify before budget approval):

| Item | Model | Monthly cost |
|---|---|---|
| R2 storage | 50 TB × $0.015 | ≈ $750 |
| R2 writes | 100M × $4.50/M | ≈ $450 |
| R2 origin reads | 2B × $0.36/M | ≈ $720 |
| R2 total | Egress $0 | ≈ **$1.9k** |
| Stream | 100K stored minutes ($500) + 10M delivered minutes ($10,000) | ≈ **$10.5k**; video delivery dominates, so cap clip length |
| Cloudflare Images | Pricing not retrieved | Quote/verify |

Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 03 §6](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [note 02 Q6](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [note 01 §2, §4, §7](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); [note 05, maps](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md). R2, Stream and Mux prices come from third-party 2026 guides, and the Mux figures conflict. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
