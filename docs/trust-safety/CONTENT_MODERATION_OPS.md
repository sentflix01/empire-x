# Nodbusiness — Content Moderation Operations

> Last reviewed: 2026-12-22 (photo check, NB-093); 2026-12-21 (§0 and the runbook; the rest is a target design) · Owner: Trust & Safety lead (the founder until one is hired)

> **Outdated for enforcement and appeals (2026-12-21, audit NB-120).** The one policy is
> [MODERATION_POLICY.md](MODERATION_POLICY.md): actions, reply targets and appeals. §0 of this page is the working procedure
> and matches it. Everything from §1 on is a target design for a larger team, not what runs.
> The earlier notes about the conflict between the four documents: `git show 29e90896:<this file>`.

> **How Nodbusiness moderates user-generated content at scale — from automated detection through human review to policy enforcement.**
> Moderation protects the community, satisfies legal obligations, and maintains advertiser/partner confidence.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| UGC | User-Generated Content |
| T&S | Trust and Safety |
| ML | Machine Learning |
| NLP | Natural Language Processing |
| CSAM | Child Sexual Abuse Material |
| SLA | Service Level Agreement |
| QA | Quality Assurance |
| API | Application Programming Interface |
| DMCA | Digital Millennium Copyright Act |
| ToS | Terms of Service |
| KPI | Key Performance Indicator |
| BPO | Business Process Outsourcing — outsourced moderation vendors |
| FTE | Full-Time Equivalent |
| AHT | Average Handle Time — time to review one piece of content |
| FPR | False Positive Rate — legitimate content incorrectly removed |
| FNR | False Negative Rate — harmful content incorrectly allowed |

---

## 0. What Runs Today (code, 2026-12-09)

> Re-checked 2026-12-21: comments and edits are now checked too, and stories can be reported and removed.

> Added 2026-12-09 to match the code. The rest of this document is the target
> operating model. The reporting flow end to end, from the user's side, is in
> [ABUSE_REPORTING.md §0](ABUSE_REPORTING.md#0-what-exists-today-read-first);
> the decision record is in `project-brain/DECISIONS.md`.

**Automated text check (Clef).** New and edited posts and comments (`backend/routes/posts.ts`)
and chat messages (`backend/routes/messages.ts`) are classified before they are
saved by `backend/lib/clef.ts`, which calls Cloudflare Workers AI
(`@cf/cloudflare/clef-flash`) for a spam score, a policy category (harassment,
explicit, violence, misinformation or none) with a confidence, and an urgency
score. Only the first 2,000 characters are sent, with a 3-second timeout.

| Clef result (`decide()`) | Rule | What happens |
|---|---|---|
| **block** | spam ≥ 0.92, or a policy category with confidence ≥ 0.85 | Not saved. The author gets a 400 ("could not be published / sent, review our content guidelines"); a warning is logged with the scores. |
| **flag** | spam ≥ 0.70, or a policy category with confidence ≥ 0.60 | Saved and shown, and an automated report enters the queue: `reason = 'auto_flagged'`, `is_automated = TRUE`, no reporter, one open flag per target, with the scores in `details` (`flagContent` in `backend/lib/moderation.ts`). |
| **pass** | anything else | Saved normally. |

Limits to know when you work the queue:

- **Optional and fail-open.** It runs only when `CLOUDFLARE_ACCOUNT_ID` and
  `CLOUDFLARE_AI_TOKEN` are set on the backend. Without them, or when the call
  errors or times out, everything passes. Check the deployment's variables
  before you rely on it; whether it is on in production is the owner's
  setting. Cloudflare's free Workers AI allowance covers roughly 700 checks a
  day (per `lib/clef.ts`).
- **Text only: posts, comments and messages.** Stories, listings, reviews,
  profiles, websites, images and files are not classified. The `urgent` score is
  computed but not used: self-harm signals are not routed anywhere
  automatically.
- **A block leaves no queue item.** Blocked text is never stored, so there is
  nothing to review and no appeal; only the log line records it.

**Photo check (built, off; NB-093).** `backend/lib/imageCheck.ts` can send a small copy of each uploaded JPEG, PNG or WebP
photo (512 px, no camera or location data) to the same Cloudflare model and ask for nudity and graphic violence. At 0.85 or
more it puts one automated report about the uploader in the queue, with the scores and the photo's address. It never blocks or
hides. It runs after the upload, one photo at a time, at most 1,000 a day per server; videos, documents and private ID
photos are not checked. It has been tested with a stand-in, not with the live model.

Before switching it on (`IMAGE_CHECK=on` in Render): the owner accepts it, the published Privacy Policy names it (photos,
including photos sent in chats, go to Cloudflare), and a person tries it on harmless photos to judge the threshold.

**Known child abuse images** need hash matching, which only approved services offer. The photo check is **not** that, and
suspected material must never be sent to a classifier by hand. Free routes, all owner steps (checked 2026-12-22):

| Service | Free? | What it needs |
|---|---|---|
| PhotoDNA Cloud (Microsoft) | Free for qualified services | Apply on microsoft.com/photodna; an outside company checks the applicant |
| Image Intercept (Internet Watch Foundation) | Free up to 1 million checks a month for small eligible companies | Application with company registration; whether Ethiopian companies qualify is not stated |
| CSAM Scanning Tool (Cloudflare) | Free on every plan | Our own domain with the photos served through Cloudflare; it cannot scan `supabase.co` addresses |

**Report queue and actions.** Every report, from a user (`POST /api/moderation/report`)
or from Clef, is a row in `reports`. Admins work it in Admin → Reports
(`GET /api/moderation/reports`): open reports sort by reason, most severe first
(child safety, under 18, suicide or self-harm, violence, nudity, hate,
harassment, scam, fake business, inappropriate, automated flag, spam, other),
then oldest first, each with the target's owner,
a preview and a link. Acting on one is
`POST /api/moderation/reports/:id/action` with an action and a reason
(`backend/routes/moderation.ts`, rules in `backend/lib/moderation.ts`):

| Action | Applies to | Effect |
|---|---|---|
| `remove_content` | post, listing, comment, story (since 2026-12-21), chat message, business review | **Soft removal**: `removed_at`, `removed_by`, `removal_reason` are set (a listing is also archived and cannot be relisted; a review is set to `hidden` and the business rating is recomputed; a chat message disappears for both people). Nothing is deleted until the purge (below), so the evidence stays. Accounts cannot be removed this way: warn or ban instead. On an item hidden pending a child-safety review the button reads **Confirm removal**. |
| `remove_content` on a **website** (since 2026-12-18) | website | **Takedown**: the site leaves every public page and its address shows "This website is unavailable"; it is kept, cannot be edited, published or deleted, and can be appealed. The button reads **Take down website**. Admins can also take a site down or restore it without a report in **Admin → Websites** (reason required; the owner is told). A child-safety report on a website does not hide it by itself: decide it first. Taken-down websites are not purged automatically. |
| `warn` | the owner of any target | In-app warning naming the reason. |
| `ban` | the owner of any target (not an admin, not yourself) | Account suspended with no end date (`is_banned`, `ban_reason`); cached auth dropped, every session revoked and sockets disconnected at once. |
| `dismiss` | any | No change to the target. On an item hidden pending a child-safety review the button reads **Restore**: the item is visible again and its evidence hold is released. |

A reason is required for every action except `dismiss`. One transaction
closes the report **and every other open report on the same target**, records
`resolved_by`, `resolution_action` and `resolution_note`, sends the owner an
in-app statement of reasons, and tells each human reporter the outcome. After
it commits, an `audit_logs` row `moderation.<action>` records the actor, the
report id, the reason and the target owner. `PUT /api/moderation/reports/:id`
changes only the status (with a note) and is audit-logged as `report.<status>`;
it refuses to close a report whose item waits for a child-safety decision.
Every action also writes a `moderation_decisions` row: the record appeals and
the purge read (see Retention below).

**Not built yet:** video
classification, CSAM hash matching, URL-safety checks, the 1% QA sample,
SLA timers or alerts on the queue, and moderator roles other than `admin`.
CSAM and law-enforcement reports are made manually.
### Child-safety reports: runbook

Reasons `child_safety` ("Child sexual abuse or exploitation") and `underage`
("This person may be under 18") are on the report forms for posts, comments,
stories, listings, websites, people and chat messages (DECISIONS 2026-12-09, decision 2). When one arrives:

1. **Automatically, at once:** the item is hidden from everyone (posts,
   listings, comments, stories, chat messages, business reviews; an account or a
   website is not hidden by a report), a 1-year evidence hold is placed (`evidence_holds`, with a
   snapshot of the item and of its owner's email and name), and every admin
   gets a Telegram message, or an email when they have not linked Telegram
   or Telegram fails. The alert says only "Urgent child-safety report", the
   report id and the admin link. One alert per item per 24 hours. A
   reporter's sixth child-safety report in 24 hours is only queued (abuse
   limit).
2. **Open Admin → Reports.** The report is at the top, marked "hidden until
   you decide" and "evidence kept until …". **Do not download, screenshot,
   forward or re-upload the content**, not even to another admin: possessing
   or sending abuse material is itself an offence. There is no download
   button on purpose.
3. **Decide:**
   - Abuse material or a real risk to a child: **Confirm removal** (or
     **Ban owner**, which also keeps the item hidden). Write the reason. The
     hold stays for 1 year.
   - Not a breach: **Restore**. The item is visible again and the hold is
     released. The owner was never told it was hidden.
4. **After confirming abuse material:** report it by hand to the Ethiopian
   Federal Police and INSA (Computer Crime Proclamation 958/2016; article
   number to be confirmed by counsel, NB-030). An NCMEC CyberTipline report
   (report.cybertip.org) is optional and voluntary for a non-US provider.
   Record what you reported, to whom and the reference number in the case
   notes (an `audit_logs` field for this is not built yet).

Not built: CSAM hash matching (Cloudflare's free CSAM Scanning Tool needs media
served through a Cloudflare-proxied domain), SHA-256 hashes of held files,
and automatic alerts for `self_harm` reports (they sort near the top only).
The 15-minute response is a target, not a guarantee: there is no on-call rota.

### Retention of removed content

Decision 8 of DECISIONS 2026-12-09, run by the daily `moderation-purge` job
(`backend/lib/moderationRetention.ts`, `.github/workflows/scheduled-jobs.yml`):

| Content | Kept until |
|---|---|
| Removed by a moderator | 180 days after the decision, or when an appeal on it closes, whichever is later; never while an appeal is open (`moderation_decisions.appeal_pending`) |
| Removed with the Content tab buttons (no decision row) | 180 days after `removed_at` |
| Under an evidence hold (child safety) | `hold_until` (1 year), whatever the rows above say |
| Hidden pending a child-safety review | Until an admin decides |
| A deleted account's removed, reported, appealed or held content | As the rows above; its other content is erased with the account |

The purge deletes the rows and their stored files (a listing that orders
point at is blanked and marked `purged_at`), marks the decisions `purged_at`
and writes one `moderation.purge` audit row with counts. Purged content cannot
be restored; the decision row remains as the record.

**Contract for appeals:** while an appeal on a decision is open, the appeals
feature sets `moderation_decisions.appeal_pending = TRUE`; when it closes it
sets `appeal_pending = FALSE` and `appeal_closed_at`. A reversal restores the
content (clears `removed_at`), after which the purge ignores it.

**Not built yet:** image or video classification, CSAM hash matching,
URL-safety checks, the 1% QA sample, SLA timers on the queue, and moderator
roles other than `admin`. CSAM and law-enforcement reports are made manually.

---

## 1. Content Types Requiring Moderation

| Content Type | Volume Estimate | Risk Level |
|-------------|----------------|-----------|
| User posts / feed content | High | Medium |
| Business listings / showrooms | Medium | Medium |
| Product photos | High | Medium |
| User profile photos | Medium | Medium-High |
| Chat messages | Very High | Medium-High |
| Reviews and ratings | Medium | Medium |
| Comments | High | Medium |
| File uploads (PDFs, documents) | Low | Low |
| Video content (if enabled) | Medium | High |
| AI-generated content (from platform AI) | Medium | Medium |

---

## 2. Three-Layer Moderation Model

### Layer 1 — Pre-Upload Filtering (planned — not implemented)

> **Status (2026-12-09): mostly planned.** One part runs: the optional Clef text classifier blocks or flags new posts and chat messages (§0). No CSAM hash matching (PhotoDNA/PDQ), image/nudity classifier, malware scan, keyword blocklist, language detection or URL-safety check exists in the code. Uploads are checked only for type (MIME × extension), file signature and size (`backend/middleware/upload.ts`). Beyond Clef, moderation relies on **user reports and admin review** (`backend/routes/moderation.ts`). CSAM reports to NCMEC/law enforcement are made manually. Gap recorded in `docs/architecture/THREAT_MODEL.md` (file upload scanning).

Planned design — would run before content is stored or displayed:

```text
Image content:
  → PhotoDNA / Microsoft Azure Content Moderator → CSAM detection
  → ML nudity/adult content classifier (confidence threshold: 95% for auto-block)
  → File type validation (only allowed MIME types accepted)
  → File size limits (prevent storage abuse)
  → Malware scan on all file uploads

Text content:
  → Keyword blocklist (50–500 words/phrases, continuously updated)
  → Language detection (for localized moderation rules)
  → Spam classifier (NLP model)
  → NLP hate speech classifier

Link content:
  → URL reputation check (Google Safe Browsing API, URLhaus)
  → Block known phishing/malware domains
  → Auto-expand shortened URLs before checking
```

**Outcome:**
- Auto-blocked: content never stored (CSAM, known malware links, keyword blacklist matches)
- Auto-flagged: content stored but quarantined pending review
- Cleared: content published, may still be flagged by users later

### Layer 2 — User Reporting (asynchronous, within SLA)

> Target design, not what runs. Today: [MODERATION_POLICY.md](MODERATION_POLICY.md).
Any signed-in user can report a user, post, product, comment, message or business review.
Today (§0) the API answers `201 { reported: true }` and stores no notification at
submission; the reporter gets an in-app notification when the report is closed. The
triage times below are targets: nothing in the code tracks or alerts on them yet.

```text
Report flow:
  1. User taps "Report" on post/profile/listing/message
  2. User selects reason from list
  3. Report logged with: reporter ID, content ID, reason, timestamp
  4. Content enters moderation queue
  5. Reporter receives acknowledgment ("We received your report")

Report triage:
  CSAM / child-safety reports → hidden at once, every admin alerted; target 15 minutes (§0 runbook)
  Violence threats → 1 hour
  Harassment/hate speech → 4 hours
  Fraud/scam reports → 4 hours
  Spam → 24 hours
  Other → 72 hours
```

### Layer 3 — Human Review (moderators)
Today every admin is a moderator, and the queue holds user reports and Clef flags (§0).
Target — moderators review:
- All content flagged by Layer 1 (above auto-block threshold)
- All user reports (Layer 2)
- Random 1% QA sample of published content
- All appeals from users who disagree with enforcement actions

---

## 3. Moderation Decision Framework

> Target design, not what runs. Today: [MODERATION_POLICY.md](MODERATION_POLICY.md).

When reviewing a piece of content, the moderator answers:

```text
Decision Tree:
1. Does this content violate any rule in the Community Standards?
   YES → proceed to step 2
   NO  → Clear the content, close the ticket

2. How severe is the violation?
   CRITICAL (CSAM, terrorism, credible violence threat) → 
     Immediate removal + account termination + escalate to legal
   HIGH (hate speech, serious harassment, fraud) → 
     Remove content + Level 2 warning or temporary ban
   MEDIUM (spam, fake reviews, misleading content) → 
     Remove content + Level 1 warning
   LOW (minor policy breach, first offense) → 
     Remove content + in-app guidance (no formal warning)

3. Is this the user's first violation?
   YES → Apply minimum enforcement for the severity level
   NO (check history) → Step up enforcement by one level

4. Document the decision:
   → Content ID
   → Rule violated (specific section of Community Standards)
   → Action taken
   → Moderator ID
   → Any escalation reason
```

In the product today, step 4 is automatic: the action endpoint stores the
report's resolution (`resolved_by`, `resolution_action`, `resolution_note`)
and writes an `audit_logs` row; write the rule broken into the reason, because
the owner sees that text (§0). Severity levels and "step up one level" are
not enforced by the code; the moderator chooses `warn`, `remove_content` or
`ban`.

---

## 4. Moderator Operations

### Phase 1 (0–50,000 users): Founder-led
- CEO or designated team member handles escalated reports
- User reports and admin review handle all volume (automated Layer 1 is not built)
- Target: < 10 manual reviews per day
- Tool: Simple internal admin panel in the Admin dashboard

### Phase 2 (50,000–500,000 users): Small T&S team
- 2–3 dedicated moderators
- One T&S lead (sets policy, handles appeals)
- Tooling: Upgrade admin panel with moderation-specific features
- Language coverage: Primary user languages

### Phase 3 (500,000+ users): Scaled operations
- Dedicated T&S team (5–15 people) + BPO (Business Process Outsourcing) for volume
- 24/7 coverage via timezone distribution
- Specialist reviewers for: payments/fraud, legal escalations, hate speech
- Regular training refreshes (monthly)

### Moderator Guidelines
```text
Every moderator must:
  □ Complete full training before reviewing live content
  □ Pass certification on Community Standards
  □ Never review content from their home country alone (potential bias)
  □ Take mandatory breaks when reviewing graphic content (mental health)
  □ Never discuss case specifics outside the moderation team
  □ Escalate any content that is difficult or uncertain — never guess on hard cases
  □ Meet AHT targets without sacrificing accuracy
```

### Moderator Wellbeing
Content moderators are exposed to harmful content. Required protections:
- Maximum 4 hours of graphic content review per day
- Access to confidential mental health counseling
- Regular team check-ins (at least bi-weekly)
- Ability to escalate and rotate away from difficult content types
- Annual mental health leave policy

---

## 5. Content Appeals Process

> Target design, not what runs. Today: [MODERATION_POLICY.md](MODERATION_POLICY.md).

> **Built (2026-12-09, DECISIONS.md "App batch" decision 3; `backend/lib/appeals.ts`):**
> each `moderation_decisions` row (remove content, warn, ban) can be appealed **once**
> by the person it was about, within **180 days**, at Privacy & Security → Account
> standing (`/account/standing`) or, while suspended, on the signed-out `/appeal`
> page after an emailed 6-digit code (the code gives a 30-minute token that only the
> appeal endpoints accept). Moderators work the queue in **Admin → Appeals**:
> write a note (sent to the person), then **Uphold** or **Reverse**. The admin who
> made the decision cannot review it while another active admin exists; if they are
> the only admin they may, and the appeal and the `appeal.<outcome>` audit row record
> `same_reviewer: true`. A `child_safety` decision always needs a second admin.
> Reversal restores removed posts, comments and reviews (a listing comes back as a
> draft), lifts a suspension unless another suspension decision still stands, or
> withdraws a warning. The person is notified in the app, and by email when the
> account is or was suspended. Not built from the target below: review SLA timers,
> the "modified" outcome and the second appeal. The flow below stays the target.

```text
User receives enforcement action (content removed / account restricted)
  ↓
User can appeal within 180 days (Account standing, or /appeal if suspended)
  ↓
Appeal enters separate queue — reviewed by a different admin where possible
  ↓
Review SLA: 24 hours (bans) / 72 hours (content removal)
  ↓
Three outcomes:
  A. Upheld: Action was correct. User notified with clear explanation.
  B. Overturned: Error made. Content restored. Account restored. Apology sent.
  C. Modified: Severity reduced. E.g., permanent ban → 30-day suspension.
  ↓
Second appeal: Available only for permanent bans. Reviewed by T&S Lead / CEO.
No further appeals after second review.
```

---

## 6. DMCA Takedown Process (Copyright)

For users claiming their copyrighted content is on the platform:

```text
Step 1: Claimant submits takedown notice to the legal contact (`CONTACT_EMAIL` in `frontend-next/lib/legalIdentity.ts` until a role address exists) with:
  → Identification of the copyrighted work
  → Location of the infringing content (URL)
  → Good faith statement
  → Statement under penalty of perjury
  → Contact information and signature

Step 2: Nodbusiness reviews notice for completeness within 48 hours

Step 3: If valid:
  → Content removed within 24 hours
  → User who uploaded notified: content was removed + reason
  → User can submit counter-notice (has 10 business days)

Step 4: If counter-notice submitted:
  → Claimant notified — has 10 business days to file lawsuit
  → If no lawsuit: content restored
  → If lawsuit filed: content stays down until resolved

Step 5: Repeat infringers (3+ valid DMCA claims): account terminated
```

---

## 7. Moderation Metrics (KPIs)

Track these weekly:

| KPI | Target | Alert Threshold |
|-----|--------|----------------|
| CSAM response time | < 15 minutes | > 30 minutes |
| Critical report SLA adherence | > 99% | < 95% |
| High report SLA adherence | > 95% | < 90% |
| False Positive Rate (FPR) | < 5% | > 8% |
| False Negative Rate (FNR) | < 2% | > 3% |
| Moderator QA score | > 90% | < 85% |
| Appeal overturn rate | < 15% | > 20% (signals policy clarity problem) |
| Average review time (AHT) | < 3 minutes | > 5 minutes |
| Backlog (reports pending > SLA) | 0 | > 10 |

---

## 8. Tooling Requirements (integration status as of 2026-12-09)

| Function | Tool / Approach |
|---------|----------------|
| Image CSAM detection | Not integrated. Free option later: Cloudflare CSAM Scanning Tool, once media is served through a Cloudflare-proxied domain. Child-safety *reports* are built (§0 runbook) |
| Adult content ML | AWS Rekognition / Google Vision AI |
| Text classification | **Integrated:** Clef on Cloudflare Workers AI for posts and messages, optional and fail-open (§0). Wider coverage (comments, listings, reviews) is open |
| URL safety check | Google Safe Browsing API |
| Moderator dashboard | **Integrated:** Admin → Reports, in-house |
| Queue management | **Integrated:** the `reports` table, sorted by severity; no BullMQ (off by default, see `docs/architecture/C4.md#background-jobs`) |
| Case management | Custom or Zendesk (Phase 2+) |
| Transparency reporting | Custom reporting module |

---

*Owner: CEO / T&S lead (Phase 1), Head of Content Operations (Phase 2+)*
*Review cycle: Monthly metrics review, policy updated quarterly*
*Escalations: the safety contact (`CONTACT_EMAIL` in `frontend-next/lib/legalIdentity.ts` until a role address exists)*
