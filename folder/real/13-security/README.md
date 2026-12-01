# Harden the edge before the crowd arrives

**Decision:** nodbusiness.com puts **Cloudflare Enterprise (WAF, Bot Management, API Shield, unmetered DDoS, Waiting Room, client-side security)** in front of every hostname. Behind it, AWS runs **KMS and Secrets Manager**, a **multi-account landing zone with region-restricting SCPs**, and **Teleport (or SSM Session Manager)** for all human access to production. The software supply chain is gated by **Renovate, Socket, Snyk/Trivy, CycloneDX SBOMs, SLSA provenance and Sigstore signing**. The verification target is **OWASP ASVS 5.0 Level 2 overall and Level 3 for authentication, payment and admin paths**, mapped to OWASP Top 10:2025. An independent **pen test runs before launch**, and a **bug bounty follows it**. Three existing weaknesses are fixed before scale-out: Redis TLS verification is off by default, the Next.js image optimizer accepts any remote host, and per-IP rate limits punish users behind carrier NAT. The edge choice is a quality call. Cloudflare has PoPs on Ethiopia's own international path (Djibouti) and in Mombasa ([Cloudflare Djibouti](https://blog.cloudflare.com/curacao-and-djibouti)). It also ships the bot and queueing controls a 1M sign-up spike needs under one control plane for both the Vercel and AWS origins.

## Purpose

This section sets the security controls that protect availability, data and money at launch, and the evidence they generate for [14-compliance-data-residency](../14-compliance-data-residency/README.md).

## Decision: defence in depth from edge to commit

The edge enforces only coarse, identity-agnostic controls: bot scores, WAF managed rules, schema validation, geo rules and volumetric rate limits. **Authorization stays in the backend**, per `empire-x/AGENTS.md`, because Broken Access Control is still #1 in OWASP Top 10:2025. In that edition SSRF was folded into A01, and **Software Supply Chain Failures** is new at A03 ([The Register](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/); [Socket](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures)). Supply chain has the highest average incidence rate of any category (5.19%) ([Socket](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures)). That justifies the CI gates below for an npm-heavy monorepo.

## Why: the threat model has changed from demo to target

The current deployment has no WAF in the request path. `empire-x/docs/architecture/THREAT_MODEL.md` marks DDoS "Done" through Cloudflare and Oracle security groups, but neither is part of the Render/Vercel deployment ([research note 01](../../research-notes/01-current-app-requirements.md)). A public launch with payments, a 1M-user spike and an SMS/WhatsApp OTP endpoint invites credential stuffing, SMS-pumping fraud, scraping and L7 floods. Cloudflare's Waiting Room, Turnstile and Bot Management address those directly. API Shield adds schema enforcement on 371 endpoints (`empire-x/docs/PRODUCTION_READINESS_SCORECARD.md`).

## Alternatives considered

**AWS WAF + Shield Advanced + Bot/Fraud Control** is the runner-up. It keeps a single vendor and a single IAM, but Shield Advanced alone costs **$3,000/month per payer organisation plus data-transfer fees, on a one-year commitment** ([AWS Shield pricing](https://aws.amazon.com/shield/pricing); [TechTarget](https://www.techtarget.com/news/Which-should-I-choose-AWS-Shield-vs-WAF-vs-Firewall-Manager/857464/)), and its African edge is thinner. **Akamai** (App & API Protector, Prolexic) is enterprise-grade but usually costs more and is less self-serve. **HashiCorp Vault, Doppler or Infisical** for secrets add an operated dependency without a quality gain over native Secrets Manager on AWS. **Tailscale** suits internal tools, but Teleport gives session recording and per-command audit for production database access. **CloudHSM** is reserved for the case where a regulator or PSP demands a dedicated FIPS 140-3 Level 3 HSM.

## Configuration baseline

| Layer | Control |
|---|---|
| DNS/TLS | Cloudflare DNS with DNSSEC; TLS 1.2+ only, HTTP/3 on; HSTS preload; Authenticated Origin Pulls (mTLS) to the ALB; ALB security groups admit only Cloudflare ranges |
| WAF | Managed OWASP and Cloudflare rulesets in block mode after a 2-week log-only soak in staging; custom rules for `/api/auth/*`, `/api/internal/*` (deny at edge), webhook paths (provider IP allowlists) |
| Bots | Bot Management scores on sign-up, login, OTP send, search and checkout; Turnstile on sign-up and OTP; verified-bot allowlist for search engines |
| Rate limits | Edge: per-IP/ASN volumetric ceilings sized for carrier NAT. App: per-account, per-device, per-phone and per-prefix limits in Valkey ([07-cache-queue-events](../07-cache-queue-events/README.md)) |
| API Shield | OpenAPI schema upload and validation; JWT validation of Cognito tokens at edge as a pre-filter (authorization still in `api`) |
| Waiting Room | Path-level room on `/signup` and the landing flow, admitting the measured safe rate ([18-capacity-launch-plan](../18-capacity-launch-plan/README.md)) |
| Client-side | Strict CSP with nonces (kept), SRI, Cloudflare client-side security on checkout pages for SAQ A eligibility ([12-payments-infrastructure](../12-payments-infrastructure/README.md)) |
| AWS accounts | Organizations/Control Tower: management, security/log-archive, shared-services, prod (primary region), prod-DR, non-prod. SCPs deny regions outside the approved list, deny disabling CloudTrail/GuardDuty, require IMDSv2 |
| Identity for humans | IAM Identity Center, short-lived roles, no IAM user keys; FIDO2 MFA; production shell/DB access only via Teleport (or SSM) with session recording; break-glass role with alerting |
| Keys and secrets | KMS customer-managed key per data class and per region (residency evidenced by key); annual automatic rotation; Secrets Manager with 90-day rotation for DB/provider credentials; envelope encryption for PII columns and the existing credential vault |
| Data in transit | TLS verify **on** for Aurora, Valkey and all outbound calls; no `rejectUnauthorized: false` anywhere |
| Detection | GuardDuty (incl. malware protection for uploads where used), Security Hub, Inspector for ECR images, CloudTrail org trail to the log-archive account, alerts routed to incident.io |
| Supply chain | Renovate (grouped, weekly); Socket on every PR (malicious packages); Snyk or Trivy for containers and IaC; `npm ci` with lockfile and `npm audit signatures`; CycloneDX SBOM per image; SLSA L2–L3 provenance from GitHub Actions; cosign-signed images verified at deploy; pinned action SHAs; GitHub OIDC to AWS (no static keys) |
| Verification | ASVS 5.0 L2 checklist in CI review templates; L3 for auth/payment/admin; external pen test before launch, retest after fixes; private VDP at launch, managed bug bounty from stage C |

## What changes from the current empire-x app

The changes are concrete and mostly small. Redis TLS verification defaults off unless `REDIS_TLS_REJECT_UNAUTHORIZED=true` (`empire-x/backend/lib/redis.ts`). It becomes always-on, together with the DB TLS issue flagged High in `empire-x/docs/architecture/THREAT_MODEL.md`. `images.remotePatterns` allows `https://**` (`empire-x/frontend-next/next.config.ts`), which makes the image optimizer an open proxy and a cost vector. It is narrowed to the media hostname and Cloudflare Images. In-memory rate limits (TD-026, `empire-x/backend/index.ts`) move to Valkey and are re-keyed off raw IP. The trusted-proxy chain changes when Cloudflare and the ALB sit in front, because `trust proxy` is 1 hop and the client IP comes from a signed header set by the Next proxy (`empire-x/backend/lib/trustedClientIp.ts`). In the new chain, `api` trusts `CF-Connecting-IP` only on requests authenticated by origin mTLS. The startup routine that auto-creates a **public** Supabase bucket goes away (`empire-x/backend/index.ts`; [10-storage-media-cdn](../10-storage-media-cdn/README.md)). Uploads gain malware scanning and video content sniffing (`empire-x/backend/middleware/upload.ts`). The internal jobs route guarded by a bearer secret (`empire-x/backend/routes/internalJobs.ts`) is blocked at the edge and reachable only inside the VPC. The SSRF-validated outbound gateway (`empire-x/backend/services/ssrfValidator.ts`) runs on its own egress path with a deny-list for VPC and metadata ranges.

## Open decisions and risks

The edge vendor is an **owner decision** (Cloudflare recommended over CloudFront). Cloudflare Enterprise, Bot Management and API Shield have **no public prices** and need an RFQ ([research note 04](../../research-notes/04-security-identity-compliance.md)). An official Cloudflare PoP in Addis Ababa is unconfirmed: only a third-party directory lists it ([getdeploying](https://getdeploying.com/datacenters-in-ethiopia)). Validate it with the vendor. The OWASP Top 10:2025 order beyond A01/A03 and the ASVS 5.0 chapter structure come from model knowledge and were not re-verified ([research note 04](../../research-notes/04-security-identity-compliance.md)). Teleport, Snyk and Socket prices were not retrieved.

## Cost pointer

Cloudflare Enterprise is estimated at $8k–15k/month (quote required; range $5k–25k). The AWS security services, KMS/Secrets Manager, Teleport, supply-chain tooling and bug bounty together run **about $580 (A) to $9.5k (D) per month**. Pen tests are one-offs. See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[AWS Shield pricing](https://aws.amazon.com/shield/pricing), [AWS blog: estimating WAF & Shield costs](https://aws.amazon.com/blogs/aws-cloud-financial-management/how-to-estimate-your-aws-waf-and-aws-shield-advanced-costs/), [Cloudflare Djibouti](https://blog.cloudflare.com/curacao-and-djibouti), [Cloudflare Mombasa](https://blog.cloudflare.com/mombasa-kenya-cloudflares-43rd-data-center/), [The Register on OWASP Top 10:2025](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/), [Socket on supply chain](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures), [PCI SSC FAQ](https://pcisecuritystandards.org/faq/articles/Frequently_Asked_Question/how-does-an-e-commerce-merchant-meet-the-saq-a-eligibility-criteria-for-scripts), [tech-insider DDoS comparison](https://tech-insider.org/cloudflare-vs-aws-shield-vs-akamai-prolexic-ddos-2026/) (low-quality secondary). Research notes [01](../../research-notes/01-current-app-requirements.md), [02](../../research-notes/02-topology-cloud-compute.md), [04](../../research-notes/04-security-identity-compliance.md).
