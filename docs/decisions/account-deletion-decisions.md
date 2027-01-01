# Account deletion and data export

**Decided:** 2026-10-15 by the product owner. **Implemented in:** `backend/lib/accountData.ts`, `backend/routes/auth.ts` (`GET /api/auth/me/export`, `DELETE /api/auth/me`), `backend/db/migrate54.js`, `frontend-next/views/PrivacyAndSecurity.tsx`.

Last reviewed: 2026-12-23

## Context

The Service Agreement promises users the right to delete their account and export their data. The Settings buttons existed, but `DELETE /api/auth/me` did not exist and "Export" returned only the account row.

## Decision: anonymize, keep financial records

Deleting an account **anonymizes** it instead of removing the `users` row. Orders, wallets, wallet transactions, commissions and partnership payouts reference the user; they are kept for accounting, tax and disputes, without the person's identity.

| Data | What happens |
|---|---|
| Profile, posts, comments, likes, stories, follows, blocks, saves, wishlists, cart, notifications, push subscriptions, poll votes, verification requests, points, live location, messages sent, conversation membership | Deleted, except evidence (next row) |
| Posts, comments and messages sent that a moderator removed, that are hidden pending a child-safety review, reported (open report), under appeal or under an evidence hold | Kept with their files until the moderation purge (180 days after the decision or a closed appeal; 1 year under a child-safety hold); the author name copies on them are cleared. Changed 2026-12-09 (DECISIONS "App batch", decision 8) |
| Reviews | Deleted; ratings of the affected products are recalculated |
| Websites, with their history | Deleted (part 3, since 2026-12-23) |
| Products, rooms, tours, classes and bookable services nobody ordered | Deleted (part 3) |
| The same in a past order, and products a customer reviewed | Emptied and hidden: words, photos and codes go. The order keeps its own title and price |
| A reported, removed or held website or product | Kept, hidden, with its photos until the case ends; then erased by the `account-erasure` job |
| Staff names, opening times, delivery zones, quick replies, open requests to close the business | Deleted (part 3) |
| Gift cards sold | Kept with their offer, as proof for the customer. Offers never sold are deleted |
| Coupons | Switched off |
| Stripe plan | Cancelled at once, without a refund; tried again every 15 minutes when Stripe does not answer |
| Business page | Hidden from everyone but admins (since 2026-12-23), also for accounts deleted earlier. Emptied (part 3): only its name, category and type stay, for past orders |
| Business contact email, phone and address, pickup address and map position | Cleared |
| Payment accounts (bank details), API keys, webhooks, connected data sources and their checks, newsletter sign-ups on the person's websites | Deleted (since 2026-12-23) |
| Active or pending profile partnerships | Set to `terminated` |
| Orders where the user is the buyer | Kept; `buyer_name`, `buyer_phone`, `buyer_email`, `delivery_address`, `notes` cleared |
| Wallet and wallet transactions, commissions, payouts | Kept unchanged |
| `users` row | Email becomes `deleted-<id>@deleted.invalid`; name, password hash, OAuth id, OTP/reset tokens, referral code and Telegram id cleared; `is_banned = TRUE`, `ban_reason = 'account_deleted'`, `deleted_at` set |

### Stored files (changed 2026-12-23, plan part 1)

After the database change is saved, a file named in the person's rows is deleted only when **they uploaded it**
(`uploaded_files`, `backend/lib/uploadLedger.ts`) and **nobody else uses it** (`backend/lib/fileUses.ts`):

- A photo they only linked to stays. Before this, linking to someone's photo and deleting the account deleted it.
- Their own photo stays while another person's post, website, business or product shows it, or while a reported post
  or message needs it. It then belongs to that other account and goes with it.
- Identity documents always go.
- For files uploaded before the record existed, the uploader is the only account that uses the file. If two or more
  use it, it stays.
- If either check cannot run, the files stay queued and are tried again.

**Part 3 (2026-12-23):** every file the person uploaded is covered, also shop photos and photos no page uses any more.
The files are listed in `account_erasure_files` in the same transaction as the deletion, so none is lost. The request
deletes them for up to 5 seconds; the `account-erasure` job (every 15 minutes) does the rest and retries failures, each
time later (15 minutes up to a day). A file that failed 5 times is logged as an error on every run.

**Switch:** `account_deletion_erase_shop`. Off: the shop is hidden as in part 2 and nothing in it is erased.

**Accounts deleted earlier** have no `account_erasures` row, so the job does not touch them. Their clean-up needs the
owner's separate approval.

**The plan-expiry job** (`subscription-lifecycle`) skips deleted accounts. It would have deleted the business ten days
after its plan ended, with its gift cards and the name buyers see on their orders.

## The deletion window (part 4, 2026-12-23)

Privacy & Security → Delete Account (`frontend-next/components/account/`) shows, for this account:

1. what stops the deletion (wallet balance, open orders);
2. a warning when customers still have unused gift cards or packages: how many, and the money and visits left. It is a
   warning, not a block: the seller decides;
3. what is deleted, what is kept, and that a paid plan ends without an automatic refund;
4. "Download my data", with a note that links to photos in the file stop working after deletion.

The figures come from `GET /api/auth/me/deletion-summary`. If they cannot be loaded, the window says so and still names
gift cards. The under-18 screen shows the same facts.

## Accounts deleted earlier

Admin → Deletions → "Data left from deleted accounts" shows totals only (`GET /api/admin/deleted-accounts`, since
2026-12-24). It changes nothing: the clean-up of accounts deleted before the shop eraser needs the owner's approval first.

## Guards

- The request must include `confirm: "DELETE"`. Accounts with a password must also send it; Google-only accounts confirm by typing only.
- Refused while the wallet balance is above zero (`WALLET_BALANCE`) or any order as buyer or seller is not `completed`, `cancelled`, `refunded`, `payment_failed` or `expired` (`OPEN_ORDERS`). An `expired` direct order still blocks when the buyer reported a payment (`payment_reported_at` set) that the seller never confirmed (2026-12-09: expired orders used to block for good). A membership the seller confirmed as paid does not block the member, who cannot cancel it; its order is completed with the deletion (2026-12-24). It still blocks the seller.
- The last admin cannot be deleted. Demo accounts are refused (they expire with their session).
- **Admin delete** (`DELETE /api/admin/users/:id`) keeps the same blocks. Since 2026-12-09 (DECISIONS 2026-12-09 App batch, decision 7) an admin may override an `OPEN_ORDERS` block, with `override: true` and a reason of at least 20 characters, only when the wallet balance is zero and every open order is unpaid: `requested`, `awaiting_payment`, or `expired` with no reported payment. The override cancels the `requested` and `awaiting_payment` orders in the same transaction, releases their reserved stock, tells the other party (in-app; guest buyers by email) and writes the audit action `user.delete.override` with the reason and the cancelled order ids. Any other open order (`pending`, `payment_reported`, `paid`, `confirmed`, `processing`, `shipped`, `delivered`, `disputed`, returns, or `expired` after a reported payment) and any wallet balance still block. Code: `backend/lib/adminDeletionOverride.ts`.
- After deletion the user cache is invalidated, sessions are revoked (when Redis is available), sockets are disconnected and the refresh cookie is cleared. The banned flag makes the auth middleware reject any token still held.

## Export

`GET /api/auth/me/export` returns JSON with the account (no password hash, OTP or tokens), profile, content, orders as buyer or seller, reviews, messages sent, businesses, showrooms, products, coupons, partnerships, return requests, the list of uploaded files, the rest of the shop (rooms, tours, classes, services, staff, opening times, delivery zones, payment accounts, gift cards sold without their code hash; since 2026-12-24), wallet and wallet transactions, served as a download.

Since 2027-01-01 orders leave out the internal codes of the order link, the idempotency key and the receipt's storage path (`backend/lib/clientOrder.ts`): with the key a seller could have opened a guest buyer's private order link for 24 hours.

## Not done

- No scheduled hard purge after the 7-year order retention; that needs a separate retention job. (Kept moderation evidence is purged by the `moderation-purge` job, `backend/lib/moderationRetention.ts`.)
- Messages other people sent to the deleted user stay in their conversations.
