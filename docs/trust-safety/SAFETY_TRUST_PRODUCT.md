# Nodbusiness — Safety, Trust & Platform Integrity

> How Nodbusiness keeps users safe, builds trust, and prevents abuse at scale.
> **Last updated:** 2026-12-05

---

## Trust Is the Product

In emerging markets, **trust is the primary barrier to e-commerce adoption**. Buyers fear:
- Receiving a different/damaged item
- Paying and getting nothing
- Being scammed by fake sellers
- Their personal data being misused

Sellers fear:
- Buyers not paying (COD risk)
- Fake orders wasting their time
- Negative reviews from bad-faith buyers
- Their products being copied

**Every trust feature we build increases GMV more than any marketing spend.**

---

## Current Trust Infrastructure

### For Buyers
| Feature | Status | Impact |
|---|---|---|
| Seller verified badge | ✅ Built | High — visual trust signal |
| Product reviews with star rating | ✅ Built | High — social proof |
| Return request system | ✅ Built | High — safety net |
| Delivery tracking timeline | ✅ Built | Medium — visibility |
| Buyer protection message | ✅ Built (static text) | Low — needs substance |
| Escrow / payment hold | Rejected (platform holds no funds, decision 2026-10-16) | — |
| Order confirmation email | ✅ Built | Medium |

### For Sellers
| Feature | Status | Impact |
|---|---|---|
| User profile (history, connections) | ✅ Built | Medium |
| Verified buyer badge | ❌ Not built | Medium |
| COD fraud prevention | ❌ Not built | High |
| Dispute resolution process | ❌ Defined only in policy | High |

### Platform Integrity
| Feature | Status | Impact |
|---|---|---|
| Report content/users | ✅ Built | High |
| Block users | ✅ Built | High |
| Admin ban/unban | ✅ Built (August 2026) | High |
| Flagged content review | ✅ Built | Medium |
| CSAM reporting pipeline | ❌ Not built | Critical |
| Automated content moderation | ❌ Not built | High at scale |

---

## Trust Roadmap

### Rejected: Escrow / Payment Hold

**Escrow is rejected by decision.** Under the platform model of 2026-10-16
(`docs/decisions/platform-model-decisions.md`), Nodbusiness never receives or
holds buyer money: buyers pay sellers directly and the seller confirms the
payment in the app. A platform escrow would reverse that decision (and would
need an NBE licence). Do not build against it unless the decision is reopened.

Trust tools that fit the non-custodial model instead: seller verification,
payment-receipt upload with seller confirmation, business reviews tied to
orders, return requests with an agreed refund, reports and account suspension.

### Priority 1: CSAM Reporting Pipeline

**Legal obligation:** CSAM must be reported to the authorities and the
evidence preserved (at least 90 days, `MODERATION_POLICY.md` §5.1). Never
delete it first.

**Illustrative sketch** (not implemented; the NCMEC call is a placeholder —
NCMEC reporting is a registered-provider process, done manually for now):
```javascript
// When CSAM is detected or reported:
async function reportCSAM(contentId, authorId, reporterId) {
  // 1. Hide the content from everyone immediately — do NOT delete it
  await pool.query("UPDATE posts SET status = 'hidden' WHERE id = $1", [contentId]); // illustrative column
  // 2. Preserve evidence under legal hold (content, hashes, metadata, logs; ≥ 90 days)
  await preserveEvidence({ contentId, authorId, reporterId });            // to be built
  // 3. Ban the author
  await pool.query('UPDATE users SET is_banned = TRUE WHERE id = $1', [authorId]);
  // 4. Report to NCMEC CyberTipline and local law enforcement (manual today)
  await queueManualReport({ contentId, authorId });                       // illustrative
  // 5. Record every step in audit_logs
}
```

### Priority 2: Automated Content Moderation

At scale, human review cannot keep up. Add AI moderation:

```javascript
// Image moderation — check on upload
const { data } = await openai.moderations.create({
  model: 'omni-moderation-latest',
  input: [{ type: 'image_url', image_url: { url: imageUrl } }]
});
if (data.results[0].flagged) {
  // Don't allow upload; log for review
}
```

**Text moderation:** Run user posts through OpenAI Moderation API before publishing.

**Cost:** ~$0.002 per moderation call — affordable at scale.

### Priority 4: Verified Buyer Badge

Give buyers a "Verified" status after:
- Completed 3+ orders with no disputes
- Phone number verified
- Real name on profile

Display on product detail page: "Bought by X verified users"

### Priority 5: COD Fraud Prevention

Problem: Buyers order via COD, seller delivers, buyer refuses to pay.

**Solutions:**
1. Require a small deposit (10–20%) upfront for COD orders over ETB 500
2. Limit COD availability to buyers with positive order history
3. Auto-flag buyers with 2+ cancelled/refused COD orders

---

## Dispute Resolution Process

### Step 1: In-Platform Resolution (Days 1–3)
- Buyer opens dispute in Orders page
- System notifies seller
- Both parties negotiate via chat with dispute context

### Step 2: Mediated Resolution (Days 4–7)
- If unresolved, admin mediates
- Admin can view both parties' order details, messages, photos
- Admin makes binding decision

### Step 3: Refund or Hold Release
- The seller pays any agreed refund directly (Nodbusiness holds no funds)
- Admin can warn, suspend or ban a seller who does not

---

## Anti-Spam & Fake Account Prevention

### Registration
- Phone number or email verification required (OTP)
- Rate limit: max 3 registrations per IP per hour
- Google reCAPTCHA on registration form (future)

### Content
- New accounts (< 24h old) are limited to 5 posts/day
- Accounts with < 1 follower cannot DM users they don't follow
- Duplicate content detection (similar-hash check)

### Commerce
- New seller accounts cannot list more than 10 products until first order is completed
- Products priced < ETB 1 or > ETB 1,000,000 are flagged for review

---

## Trust Signals to Add to UI

These visual trust signals increase conversion rates:

```tsx
// On product detail page:
<div className="flex items-center gap-2 text-xs text-muted-foreground">
  <Shield className="w-3.5 h-3.5" />
  {/* Only claims the product can keep: no "buyer protection" or "secure payment" —
      payment goes directly to the seller. Show the seller's own return terms. */}
  <span>Verified seller · Returns: {seller.returnPolicySummary}</span>
</div>

// On seller profile:
<div className="flex items-center gap-1.5">
  <CheckCircle className="w-3.5 h-3.5 text-green-500" />
  <span className="text-xs text-muted-foreground">
    Verified seller · Member since {joinDate} · {orderCount} completed orders
  </span>
</div>

// In the direct-order modal (buyers pay the seller directly — never claim
// platform payment protection, escrow or guaranteed refunds):
<div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
  <Info className="w-4 h-4 text-amber-600" />
  <p className="text-xs text-amber-700">
    You pay {sellerName} directly using the details below. Nodbusiness does not
    hold or refund this payment. Upload your receipt so the seller can confirm it.
  </p>
</div>
```

---

## Transparency Report (Annual)

Once live, publish annually:
- Number of user reports received
- Number of accounts banned
- Number of law enforcement requests
- Number of content pieces removed
- By category: fraud, spam, CSAM, hate speech, etc.

This builds trust with users, regulators, and investors.
