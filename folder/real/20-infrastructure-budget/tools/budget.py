#!/usr/bin/env python3
"""Generates folder/real/20-infrastructure-budget/budget.csv and the tables in its README.
Single source of truth so CSV and README totals always match."""
import csv, io, os, sys, tempfile

OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TABLES = os.path.join(tempfile.gettempdir(), 'nodbusiness-budget-tables')
os.makedirs(TABLES, exist_ok=True)

# Source URLs (from research notes 02-06)
S = dict(
    fargate="https://cloudburn.io/blog/aws-fargate-pricing",
    alb="https://aws.amazon.com/elasticloadbalancing/pricing/",
    aurora="https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres",
    aurora_storage="https://cloudburn.io/blog/amazon-aurora-pricing",
    valkey="https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown",
    temporal="https://temporal.io/pricing",
    do="https://developers.cloudflare.com/durable-objects/platform/pricing",
    workers="https://developers.cloudflare.com/workers/platform/pricing/",
    typesense="https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026",
    r2="https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills",
    stream="https://apiscout.dev/guides/mux-vs-cloudflare-stream-api-2026",
    vercel="https://vercel.com/docs/plans/pro-plan",
    cognito="https://aws.amazon.com/cognito/pricing",
    whatsapp="https://developers.facebook.com/docs/whatsapp/pricing",
    esms="https://esmsafrica.io/sms-pricing",
    twilio="https://textbee.dev/sms-pricing/twilio",
    datadog="https://www.datadoghq.com/pricing/list/",
    sentry="https://docs.sentry.io/pricing",
    incident="https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie",
    k6="https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours",
    gha="https://resources.github.com/actions/2026-pricing-changes-for-github-actions/",
    ghlarge="https://dev.to/kalemi/github-actions-larger-runners-pricing-4ghg",
    ld="https://www.stackscored.com/pricing/feature-flags/compare/launchdarkly-vs-unleash/",
    drata="https://www.vendr.com/marketplace/Drata",
    support="https://aws.amazon.com/premiumsupport/pricing",
    chapa="https://payment.et/compare",
    telebirr="https://geniecapital.co/storage/drive/ZcfOnNbygYAaVBpUc5OZUHU7KkGhrCJG7NSUqDZ2.pdf",
    paystack="https://www.mypryme.com/blog/nigerian-clients-paying-via-paystack-flutterwave-links-us",
    flutterwave="https://nivarix.com/insights/best-payment-gateways-nigeria-2026",
    stripe="https://whop.com/blog/stripe-connect/",
    hyperswitch="https://toolradar.com/tools/hyperswitch-prism/pricing",
    sre="https://sre.google/sre-book/being-on-call/",
    pentest="https://securitywall.co/blog/soc-2-penetration-testing-cost-what-to-budget-and-what-affects-pricing",
    soc2="https://drata.com/learn/soc-2/cost",
    none="none - estimate",
)

# confidence -> (low factor, high factor) used for the low/expected/high totals
BANDS = {"high": (0.95, 1.10), "medium": (0.80, 1.30), "low": (0.60, 1.75),
         "quote": (0.60, 2.00), "placeholder": (0.75, 1.50)}

# (category, service, vendor, pricing_model, unit_price, A, B, C, D, confidence, source_key, verification, assumption)
L = [
 ("compute","ECS Fargate Graviton - prod api/realtime/worker","AWS","per vCPU-hour + GB-hour, per-second billing",
  "$0.03238/vCPU-h ARM us-east-1 (Mar 2026); modelled $33/vCPU-month incl. 2 GB/vCPU memory (est.) and +15% eu-central-1 uplift (est.)",
  264,2310,528,1980,"medium","fargate","Secondary tracker; memory and EU rate not retrieved - verify in AWS Pricing Calculator",
  "Average vCPU: A 8, B 70 (pre-scaled launch week), C 16 (min 2 tasks/service/AZ), D 60 (api 24, realtime 20, worker 16)"),
 ("compute","ECS Fargate - non-prod (staging, previews, DR pilot light)","AWS","per vCPU-hour + GB-hour",
  "as above ($33/vCPU-month modelled)",200,330,330,660,"medium","fargate","Secondary tracker - verify",
  "A 6, B/C 10, D 20 average vCPU"),
 ("network","Application Load Balancers (api, realtime; prod + staging)","AWS","per ALB-hour + per LCU-hour",
  "$0.0225/ALB-h + ~$0.008/LCU-h (us-east-1)",60,600,250,900,"low","alb","LCU rate secondary; LCU volume estimated",
  "LCUs driven by new/active WebSocket connections and bytes; B and D dominated by connection LCUs"),
 ("network","Data transfer out, NAT Gateway, inter-AZ traffic","AWS","per GB",
  "not retrieved (estimate)",150,1500,500,3000,"low","none","Not retrieved - model in AWS Pricing Calculator",
  "Origin->Cloudflare API egress ~15 TB/mo at D (1M DAU x 100 calls x ~5 KB); media never egresses from AWS (R2)"),
 ("database","Aurora PostgreSQL I/O-Optimized - prod compute (writer + readers)","AWS","Serverless v2 per ACU-hour; provisioned Graviton + RI after spike",
  "$0.16/ACU-h I/O-Optimized us-east-1 (AWS bulk price list 2026-11-30, via competitor source); +15% EU (est.)",540,5370,1610,14000,"medium","aurora","Competitor-cited AWS list price; provisioned/RI rates not retrieved",
  "A 4 ACU avg; B 40 ACU avg (Serverless v2 spike); C 12 ACU-equivalent; D 160 ACU-equivalent ($21.5k on Serverless v2) moved to provisioned Graviton + RIs, assumed ~35% cheaper (unsourced)"),
 ("database","Aurora I/O-Optimized storage","AWS","per GB-month (I/O included)",
  "$0.225/GB-month (+15% EU est.)",13,78,207,518,"medium","aurora_storage","Secondary - verify",
  "A 50 GB, B 300 GB, C 800 GB, D 2 TB"),
 ("database","RDS Proxy","AWS","per DB vCPU-hour","not retrieved (estimate)",30,250,100,400,"low","none","Not retrieved",
  "Sized to writer + reader vCPU"),
 ("database","Aurora Global Database secondary (DR region) + replicated writes","AWS","per ACU/instance-hour + per million replicated writes",
  "$0.16/ACU-h basis; replication rate not retrieved",0,900,650,2650,"low","aurora","Replication I/O rate not retrieved",
  "Headless/small reader in DR region enabled at launch: B/C ~4-6 ACU, D ~16 ACU + replicated I/O"),
 ("database","Backups: Aurora PITR/snapshots + AWS Backup cross-region copies","AWS","per GB-month backup storage",
  "not retrieved (estimate)",30,100,150,600,"low","none","Not retrieved",
  "35-day PITR + monthly snapshots retained 1 year, copied cross-region"),
 ("database","Non-prod databases (staging, prod-size restore drills)","AWS","per ACU-hour",
  "$0.16/ACU-h basis",400,400,400,800,"low","aurora","Estimate",
  "Staging Aurora always on; quarterly prod-size restore drill clusters"),
 ("cache","ElastiCache for Valkey - cache, sessions, rate limits, Socket.IO adapter","AWS","Serverless: per GB-hour + per million ECPU",
  "$0.084/GB-h + $0.0023/M ECPU (us-east-1; +15% EU est.)",100,1000,420,2100,"medium","valkey","Secondary (competitor blog) - verify",
  "C 5 GB hot data; D 20 GB + ~100k ops/s"),
 ("queue","ElastiCache for Valkey - BullMQ (non-evicting, Multi-AZ node cluster)","AWS","per node-hour",
  "node price not retrieved (estimate)",150,600,300,900,"low","none","Not retrieved",
  "Primary + replica per shard, AOF on, noeviction"),
 ("queue","Temporal Cloud (order/payment sagas)","Temporal","per million Actions, tiered",
  "$50/M Actions first 5M, tiers down to $25/M above 100M (pay-as-you-go since ~Sep 2026)",0,200,100,875,"medium","temporal","Single-source plan change - verify",
  "~20 Actions/order; C ~100k orders/mo, D ~1M orders/mo; A covered by $150 launch credit"),
 ("queue","SQS / SNS / EventBridge fan-out","AWS","per million requests","not retrieved (estimate)",5,100,30,200,"low","none","Not retrieved",""),
 ("realtime","Cloudflare Workers Paid + Durable Objects (realtime phase 2)","Cloudflare","$5/mo base; per million requests; per GB-s",
  "$5/mo; DO $0.15/M requests, incoming WS msgs billed 20:1, outgoing free; $12.50/M GB-s",5,5,50,500,"medium","do","Vendor docs via search snippet - verify",
  "Phase 2 migration before ~100k concurrent sockets; parallel run at D"),
 ("search","Typesense Cloud (HA 3-node cluster)","Typesense","per cluster-hour (RAM/CPU), no per-search fee",
  "from $21.60-$29.99/mo (smallest); large HA clusters not retrieved",100,800,600,2500,"low","typesense","Secondary - large-cluster price not retrieved",
  "D sized for ~5M products/merchants with geo + vector fields"),
 ("storage","Cloudflare R2 (media + private documents)","Cloudflare","per GB-month + per million operations, $0 egress",
  "$0.015/GB-month; Class A $4.50/M; Class B $0.36/M; egress free",10,320,400,1900,"medium","r2","Secondary - verify",
  "D: 50 TB stored, 100M uploads, 2B origin reads"),
 ("media","Cloudflare Images (resize, AVIF/WebP)","Cloudflare","per transformation/stored/delivered image",
  "not retrieved (estimate)",20,500,400,2000,"low","none","Not retrieved",""),
 ("media","Cloudflare Stream (short video)","Cloudflare","per 1,000 minutes stored + delivered",
  "$5/1k min stored; $1/1k min delivered; encoding included",50,600,1100,10500,"medium","stream","Secondary - verify",
  "D: 100k min stored + 10M min delivered; C: 20k stored + 1M delivered"),
 ("media","Upload malware scanning (ClamAV workers; optional managed scanner)","AWS / self-hosted","worker compute + optional per-GB managed scan",
  "not retrieved (estimate)",20,100,80,300,"low","none","Not retrieved",""),
 ("edge","Cloudflare Enterprise (CDN, WAF, Bot Management, API Shield, DDoS, Waiting Room, client-side security)","Cloudflare","annual contract",
  "quote only; no public price",250,8000,8000,15000,"quote","none","QUOTE REQUIRED - estimate range $5k-25k/mo",
  "A on a Business-plan account during build; Enterprise annual commit from launch, re-tiered at D"),
 ("frontend","Vercel (Pro during build; Enterprise from launch)","Vercel","Pro $20/seat + usage; Enterprise annual contract",
  "Pro $20/mo per deploying seat incl. $20 usage; Fast Data Transfer from $0.15/GB; Enterprise quote",200,5000,5000,10000,"quote","vercel","QUOTE REQUIRED for Enterprise",
  "API no longer proxied through Next host; media off Vercel bandwidth"),
 ("identity","Amazon Cognito Plus (login, MFA, passkeys, threat protection)","AWS","per monthly active user",
  "$0.020/MAU, no free tier on Plus (AWS worked example)",40,20000,5000,50000,"medium","cognito","Vendor page via search snippet; volume discounts not published - negotiate",
  "MAU: A 2k, B 1M, C 250k, D 2.5M (DAU/MAU 40%)"),
 ("messaging","WhatsApp authentication messages (OTP, primary)","Meta (via BSP)","per delivered message",
  "$0.0040/msg Rest of Africa authentication (rate card Oct 2026, rechecked 2026-11-20)",10,4500,900,3000,"medium","whatsapp","Vendor rate card via secondary - verify; BSP margin excluded",
  "75% of phone OTPs: B 1.125M, C 225k, D 750k messages"),
 ("messaging","Local Ethiopian/African SMS aggregator (OTP fallback)","eSMS Africa / AfroMessage / direct sender ID","per SMS",
  "~$0.0331/SMS Ethiopia (eSMS Africa index 2026-11-03); never Twilio (~$0.3425/segment)",20,12400,2500,8300,"medium","esms","Aggregator index - get written quote",
  "25% of phone OTPs: B 375k, C 75k, D 250k SMS"),
 ("messaging","Amazon SES (transactional email)","AWS","per 1,000 emails","not retrieved (estimate)",10,500,300,2000,"low","none","Not retrieved",
  "D ~20M emails/mo incl. digests"),
 ("messaging","Web Push / FCM","Google / browsers","free","$0",0,0,0,0,"high","none","Free tier",""),
 ("maps","Map tiles: MapTiler or self-hosted OSM vector tiles","MapTiler / self-hosted","subscription or self-hosted on R2","not retrieved (estimate)",0,300,300,1000,"low","none","Not retrieved",
  "Public OSM tile servers forbidden for production load"),
 ("ai","AI gateway + LLM inference (Bedrock / Anthropic / OpenAI)","AWS Bedrock / providers","per token; budgeted as a hard monthly spend cap at the gateway",
  "cap, not a price",200,1500,1000,5000,"low","none","Cap set by owner",
  "Existing per-user hourly limits stay; gateway enforces org-level cap"),
 ("analytics","PostHog + event warehouse (ClickHouse Cloud or BigQuery)","PostHog / ClickHouse","per event / per compute","not retrieved (estimate; provisional pick)",0,1300,1100,4500,"low","none","Not retrieved",""),
 ("observability","Datadog (infra, APM, logs, RUM, session replay)","Datadog","per host, per GB, per 1M indexed events, per 1k sessions",
  "Infra Pro $15 + APM $31/host; logs $0.10/GB ingest, $1.70/M indexed; RUM $0.15/1k; replay $2.50/1k (annual)",500,6400,1600,10200,"medium","datadog","Fetched vendor list page 2026-12-01; volumes estimated",
  "D: 40 hosts, 3 TB logs, 10-20% indexed, 30M RUM sessions, 1% replay"),
 ("observability","Datadog Synthetics","Datadog","per 10k API test runs","$5/10k API runs; $12/1k browser runs",200,650,650,650,"medium","datadog","Fetched vendor list page 2026-12-01",
  "10 critical checks, 1-min, 3 locations (~1.3M runs/mo)"),
 ("observability","Sentry Business (errors, replay)","Sentry","base plan + per-unit overage","~$80/mo annual base (third-party); overage rates not confirmed",80,800,400,1500,"low","sentry","Secondary - sentry.io not fetched",""),
 ("observability","incident.io Pro (on-call, incidents, status page)","incident.io","per user per month","$45/user/mo all-in (vendor blog)",225,450,450,675,"medium","incident","Vendor-authored - verify",
  "A 5, B/C 10, D 15 responders"),
 ("testing","Grafana Cloud k6 (recurring performance tests)","Grafana Labs","per virtual-user-hour","$0.15/VUH; Pro $19/mo incl. 500 VUH",200,1000,200,500,"medium","k6","Vendor docs via search snippet",
  "Launch campaign budgeted separately as one-off"),
 ("cicd","GitHub (Enterprise seats + Actions larger runners)","GitHub","per seat + per runner-minute","$0.006/min std Linux; ~$0.012/min 4-core; seat price not retrieved",450,700,700,1200,"medium","gha","Actions price vendor-published; seats estimated",
  "8-20 engineers, ~15 builds/day each"),
 ("cicd","IaC state and runs (OpenTofu + S3 state; optional HCP Terraform/Spacelift)","self-hosted / vendor","free or per-run","not retrieved (estimate)",100,200,200,400,"low","none","Not retrieved",""),
 ("cicd","LaunchDarkly (feature flags, kill switches)","LaunchDarkly","per service connection + per 1k client MAU","~$10-12/service connection + $8.33-10/1k client MAU; Vendr median ~$64k/yr",500,2500,2500,5300,"low","ld","Competitor/aggregator sources - quote",
  "Server-side evaluation keeps client MAU low"),
 ("security","AWS KMS + Secrets Manager","AWS","per key + per secret + per API call","not retrieved (estimate)",80,150,150,300,"low","none","Not retrieved",""),
 ("security","Landing-zone security (GuardDuty, Security Hub, CloudTrail, Config, Inspector)","AWS","usage-based","not retrieved (estimate)",200,600,500,1500,"low","none","Not retrieved",""),
 ("security","Teleport (privileged access; SSM Session Manager as free fallback)","Teleport","per user / annual","quote only",0,800,800,1500,"quote","none","QUOTE REQUIRED",""),
 ("security","Supply-chain scanning (Socket + Snyk; Renovate, Trivy, Sigstore free)","Socket / Snyk","per developer / annual","not retrieved (estimate)",300,600,600,1200,"low","none","Not retrieved",""),
 ("security","Managed bug bounty (platform + bounty pool)","HackerOne / Bugcrowd / Intigriti","annual subscription + pool","not retrieved (prior knowledge: tens of $k/yr)",0,0,3000,5000,"low","none","Not retrieved",
  "Private VDP at launch; managed programme after first pen test"),
 ("compliance","Vanta (SOC 2 + ISO 27001 + GDPR automation)","Vanta","annual, by headcount","quote; Drata comparable $20k-45k/yr (Vendr)",2500,2500,2500,3500,"quote","drata","QUOTE REQUIRED",""),
 ("compliance","EU/UK Art. 27 representative + outsourced DPO","specialist providers","monthly retainer","not retrieved (estimate)",0,1000,1000,1500,"low","none","Not retrieved",""),
 ("support","AWS Support (Business Support+ in A; Enterprise from launch)","AWS","greater of minimum or % of AWS spend",
  "Business Support+ greater of $29/mo or 9% of spend <$10k; Enterprise from $5,000/mo or % of spend",300,5000,5000,8000,"medium","support","Vendor page + secondary; Enterprise % tiers not retrieved",
  "D assumes Enterprise % of ~$80k/mo AWS spend exceeds the minimum"),
 ("other","Prototype/demo environment retained (nodbusiness.vercel.app)","Vercel / current hosts","small paid plans","estimate",100,100,100,100,"low","none","Estimate",
  "Commercial use requires Vercel Pro, not Hobby"),
]
PAY = [
 ("Chapa (Ethiopia aggregator; Telebirr, CBE Birr, cards)","Chapa","% per transaction","~2-3% (comparison site; not on chapa.co)","chapa"),
 ("Telebirr direct merchant integration","Ethio Telecom","% per transaction, negotiated","~0.5% (fintech report; set per agreement)","telebirr"),
 ("Paystack (Nigeria)","Paystack","% + fixed per transaction","1.5% + NGN100, capped NGN2,000 local; 3.9% + NGN100 intl; +7.5% VAT","paystack"),
 ("Flutterwave (pan-Africa)","Flutterwave","% per transaction","~2% local, ~4.8% intl (Oct 2026; sources conflict)","flutterwave"),
 ("M-Pesa Daraja (Kenya)","Safaricom","tariff per transaction","not retrieved","none"),
 ("Stripe + Stripe Connect (global, marketplace payouts)","Stripe","% + fixed; Connect per active account + per payout","2.9% + 30c US cards; Connect $2/active account + 0.25% + 25c/payout when platform handles pricing","stripe"),
 ("Hyperswitch Community Edition (optional orchestration)","Juspay","self-hosted, free","$0 licence (runs on own compute)","hyperswitch"),
]
for svc,ven,pm,up,sk in PAY:
    L.append(("payments-pass-through",svc,ven,pm,up,0,0,0,0,"low",sk,"Excluded from totals: GMV-driven; verify with provider",
              "Merchant-funded or revenue-netted; platform never holds customer funds"))

PEOPLE = [
 ("people","Platform/SRE engineers - Ethiopia site (UTC+3)","employees","loaded cost per FTE-month","placeholder $4,000/FTE-month",8000,12000,12000,16000,"placeholder","sre","Owner input required",
  "FTE: A 2, B/C 3, D 4"),
 ("people","Platform/SRE engineers - US site (follow-the-sun)","employees","loaded cost per FTE-month","placeholder $18,000/FTE-month",18000,18000,18000,36000,"placeholder","sre","Owner input required",
  "FTE: A-C 1, D 2; hired before launch so the rotation exists on day one"),
 ("people","On-call stipends and launch-week cover","employees","per rotation","placeholder",0,2000,1500,2500,"placeholder","sre","Owner input required",""),
 ("people","Security/compliance lead (fractional vCISO)","contractor","monthly retainer","placeholder",4000,4000,4000,6000,"placeholder","none","Owner input required",""),
]

ONEOFF = [  # (service, vendor, year, low, exp, high, confidence, source_key, note)
 ("Pre-launch penetration test (web/API, SOC 2-grade)","specialist firm",1,8000,15000,25000,"medium","pentest","Automated-scan 'pen tests' will not satisfy auditors"),
 ("Launch load-test campaign (k6, 3-5 full 7k RPS runs)","Grafana Labs",1,3000,4000,5000,"medium","k6","7k VUs x 60 min ~ $1,050 per run"),
 ("AWS Enterprise Support pre-launch overlap + launch event review (~1.5 months)","AWS",1,5000,7500,10000,"medium","support","IEM eligibility under 2026 plans unverified"),
 ("Primary-region latency probe (RUM test page / RIPE Atlas from Ethio Telecom + Safaricom)","in-house",1,500,1000,2000,"low","none",""),
 ("Ethiopian counsel: PDP Proclamation 1321/2024 residency + NBE payments/escrow opinion","law firm",1,10000,20000,30000,"low","none","Estimate; blocking decision"),
 ("EU/UK/US privacy, DSA, AI Act, consumer-law review","law firm",1,15000,25000,40000,"low","none","Estimate"),
 ("Data-protection registrations (Nigeria DCPMI, Kenya ODPC, SA Information Regulator, Egypt PDPL licences)","regulators",1,2000,5000,10000,"low","none","Fee schedules unverified"),
 ("US patent freedom-to-operate opinion (flag-level; no search performed)","patent counsel",1,10000,15000,30000,"low","none","Estimate"),
 ("Data migration and cut-over rehearsals (dual-running environments)","AWS",1,2000,4000,8000,"low","none",""),
 ("Post-launch pen-test retest","specialist firm",1,3000,5000,8000,"low","pentest",""),
 ("SOC 2 Type II audit (first report, ~9-15 months after kickoff)","CPA firm",2,12000,30000,50000,"medium","soc2",""),
 ("ISO 27001:2022 certification audit (stage 1 + 2)","certification body",2,15000,25000,40000,"low","none","Prior-knowledge range, unverified"),
 ("Annual penetration test (year 2)","specialist firm",2,8000,15000,25000,"medium","pentest",""),
]

def subtotal(rows, i):
    return sum(r[i] for r in rows)

infra = L
idx = {"A":5,"B":6,"C":7,"D":8}
sub = {k: subtotal(infra, i) for k,i in idx.items()}
cont_pct = {"A":0.10,"B":0.25,"C":0.10,"D":0.10}
cont = {k: round(sub[k]*cont_pct[k], -1) for k in idx}
CONT = ("contingency","Contingency (A 10%, B 25% launch-month, C/D 10% of infrastructure & tooling subtotal)","n/a","percentage of subtotal",
        "10% / 25% / 10% / 10%",cont["A"],cont["B"],cont["C"],cont["D"],"placeholder","none","Policy choice",
        "Research note 06 recommends 20-30% for the launch quarter")
infra_all = infra + [CONT]
ppl = PEOPLE
tot_infra = {k: subtotal(infra_all,i) for k,i in idx.items()}
tot_ppl = {k: subtotal(ppl,i) for k,i in idx.items()}
tot_all = {k: tot_infra[k]+tot_ppl[k] for k in idx}

def band(rows, k, which):
    i = idx[k]; s = 0
    for r in rows:
        if r[0]=="contingency":
            s += 0 if which=="low" else r[i]
            continue
        lo,hi = BANDS[r[9]]
        s += r[i]*(lo if which=="low" else hi)
    return s

# schedule: months 1-3 A, 4 B, 5-12 C; 13-18 avg(C,D); 19-24 D
def period(rows_fn):
    y1 = 3*rows_fn("A") + rows_fn("B") + 8*rows_fn("C")
    y2 = 6*(rows_fn("C")+rows_fn("D"))/2 + 6*rows_fn("D")
    return y1, y1+y2

oo_y1 = {w: sum(o[{"low":3,"exp":4,"high":5}[w]] for o in ONEOFF if o[2]==1) for w in ("low","exp","high")}
oo_y2 = {w: sum(o[{"low":3,"exp":4,"high":5}[w]] for o in ONEOFF if o[2]==2) for w in ("low","exp","high")}

res = {}
for w in ("low","exp","high"):
    fi = (lambda k: tot_infra[k]) if w=="exp" else (lambda k, w=w: band(infra_all,k,w))
    fp = (lambda k: tot_ppl[k]) if w=="exp" else (lambda k, w=w: band(ppl,k,w))
    i12,i24 = period(fi); p12,p24 = period(fp)
    res[w] = dict(i12=i12,i24=i24,p12=p12,p24=p24,o12=oo_y1[w],o24=oo_y1[w]+oo_y2[w])

aws_D = sum(r[8] for r in infra if r[2].startswith("AWS"))
aws_vals = {k: sum(r[idx[k]] for r in infra if r[2].startswith("AWS")) for k in idx}

# ---------- CSV ----------
with open(f"{OUT}/budget.csv","w",newline="") as f:
    w = csv.writer(f)
    w.writerow(["category","service","vendor","pricing_model","unit_price","stage_A_monthly_usd","stage_B_monthly_usd","stage_C_monthly_usd","stage_D_monthly_usd","one_off_usd","confidence","source"])
    for r in infra_all + ppl:
        w.writerow([r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7],r[8],0,r[9],S[r[10]]])
    for o in ONEOFF:
        w.writerow(["one-off",f"{o[0]} (year {o[2]})",o[1],"one-off","range ${:,}-${:,}".format(o[3],o[5]),0,0,0,0,o[4],o[6],S[o[7]]])

def m(x): return "${:,.0f}".format(x)
md = io.StringIO()
p = lambda s="": md.write(s+"\n")

# Price list
p("| # | Service | Vendor | Pricing model | Unit price (2026, indicative) | Source | Verification status |")
p("|---|---|---|---|---|---|---|")
n=0
for r in infra + ppl:
    if r[0]=="people": continue
    n+=1
    src = S[r[10]]; src_md = f"[source]({src})" if src.startswith("http") else "no public price"
    p(f"| {n} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {src_md} | {r[11]} |")
open(os.path.join(TABLES, "pricelist.md"),"w").write(md.getvalue())

md = io.StringIO(); p = lambda s="": md.write(s+"\n")
cats = []
for r in infra_all:
    if r[0] not in cats: cats.append(r[0])
p("| Category | Line item | Conf. | A pre-launch | B launch month | C 100k DAU | D 1M+ DAU | Stage assumption |")
p("|---|---|---|--:|--:|--:|--:|---|")
for r in infra_all:
    if r[0]=="payments-pass-through": continue
    p(f"| {r[0]} | {r[1]} | {r[9]} | {m(r[5])} | {m(r[6])} | {m(r[7])} | {m(r[8])} | {r[12]} |")
p(f"| **Subtotal** | **Infrastructure & tooling** | | **{m(tot_infra['A'])}** | **{m(tot_infra['B'])}** | **{m(tot_infra['C'])}** | **{m(tot_infra['D'])}** | incl. contingency |")
for r in ppl:
    p(f"| {r[0]} | {r[1]} | {r[9]} | {m(r[5])} | {m(r[6])} | {m(r[7])} | {m(r[8])} | {r[12]} |")
p(f"| **Subtotal** | **People** | | **{m(tot_ppl['A'])}** | **{m(tot_ppl['B'])}** | **{m(tot_ppl['C'])}** | **{m(tot_ppl['D'])}** | placeholders |")
p(f"| **TOTAL** | **Monthly run-rate** | | **{m(tot_all['A'])}** | **{m(tot_all['B'])}** | **{m(tot_all['C'])}** | **{m(tot_all['D'])}** | |")
open(os.path.join(TABLES, "stages.md"),"w").write(md.getvalue())

md = io.StringIO(); p = lambda s="": md.write(s+"\n")
# category rollup
p("| Category | A | B | C | D | Share of D |")
p("|---|--:|--:|--:|--:|--:|")
roll = {}
for r in infra_all + ppl:
    if r[0]=="payments-pass-through": continue
    c = r[0]; roll.setdefault(c,[0,0,0,0])
    for j,k in enumerate("ABCD"): roll[c][j]+=r[idx[k]]
for c,v in sorted(roll.items(), key=lambda kv:-kv[1][3]):
    p(f"| {c} | {m(v[0])} | {m(v[1])} | {m(v[2])} | {m(v[3])} | {v[3]/tot_all['D']*100:.1f}% |")
p(f"| **Total** | **{m(tot_all['A'])}** | **{m(tot_all['B'])}** | **{m(tot_all['C'])}** | **{m(tot_all['D'])}** | 100% |")
open(os.path.join(TABLES, "rollup.md"),"w").write(md.getvalue())

md = io.StringIO(); p = lambda s="": md.write(s+"\n")
p("| Item | Vendor | Window | Low | Expected | High | Conf. | Note |")
p("|---|---|---|--:|--:|--:|---|---|")
for o in ONEOFF:
    p(f"| {o[0]} | {o[1]} | year {o[2]} | {m(o[3])} | {m(o[4])} | {m(o[5])} | {o[6]} | {o[8]} |")
p(f"| **Year-1 one-offs** | | | **{m(oo_y1['low'])}** | **{m(oo_y1['exp'])}** | **{m(oo_y1['high'])}** | | |")
p(f"| **Year-2 one-offs** | | | **{m(oo_y2['low'])}** | **{m(oo_y2['exp'])}** | **{m(oo_y2['high'])}** | | |")
p(f"| **All one-offs (= sum of `one_off_usd` in CSV for Expected)** | | | **{m(oo_y1['low']+oo_y2['low'])}** | **{m(oo_y1['exp']+oo_y2['exp'])}** | **{m(oo_y1['high']+oo_y2['high'])}** | | |")
open(os.path.join(TABLES, "oneoff.md"),"w").write(md.getvalue())

md = io.StringIO(); p = lambda s="": md.write(s+"\n")
p("| Budget component | 12-month Low | 12-month Expected | 12-month High | 24-month Low | 24-month Expected | 24-month High |")
p("|---|--:|--:|--:|--:|--:|--:|")
for lab,a,b in (("Infrastructure & tooling (incl. contingency)","i12","i24"),("People (placeholders)","p12","p24"),("One-off costs","o12","o24")):
    p(f"| {lab} | {m(res['low'][a])} | {m(res['exp'][a])} | {m(res['high'][a])} | {m(res['low'][b])} | {m(res['exp'][b])} | {m(res['high'][b])} |")
T = {w:(res[w]['i12']+res[w]['p12']+res[w]['o12'], res[w]['i24']+res[w]['p24']+res[w]['o24']) for w in res}
p(f"| **Total** | **{m(T['low'][0])}** | **{m(T['exp'][0])}** | **{m(T['high'][0])}** | **{m(T['low'][1])}** | **{m(T['exp'][1])}** | **{m(T['high'][1])}** |")
open(os.path.join(TABLES, "totals.md"),"w").write(md.getvalue())

print("sub",sub); print("cont",cont); print("infra",tot_infra); print("ppl",tot_ppl); print("all",tot_all)
print("res",{w:{k:round(v) for k,v in d.items()} for w,d in res.items()}); print("T",T)
print("aws",aws_vals); print("oneoff",oo_y1,oo_y2)
# key lines at D
for r in sorted(infra, key=lambda r:-r[8])[:10]: print(r[8], r[1])
