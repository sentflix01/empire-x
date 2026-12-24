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
| Products, showrooms, coupons | Unlisted (`draft` / `archived` / inactive), not deleted, because past orders point at them |
| Business page | Hidden from everyone but admins (since 2026-12-23), also for accounts deleted earlier. The row stays for past orders, with its name |
| Business contact email, phone and address, pickup address and map position | Cleared |
| Payment accounts (bank details), API keys, webhooks, connected data sources and their checks, newsletter sign-ups on the person's websites | Deleted (since 2026-12-23) |
| Active or pending profile partnerships | Set to `terminated` |
| Orders where the user is the buyer | Kept; `buyer_name`, `buyer_phone`, `buyer_email`, `delivery_address`, `notes` cleared; also trip and job details, and (2026-12-21) learner name, age, date of birth and gift recipient name |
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
- If either check cannot run, the files stay and the log says so.

Not yet covered: the photos and words of the person's website, business and products (part 3 of the plan,
DECISIONS 2026-12-23).

## Guards

- The request must include `confirm: "DELETE"`. Accounts with a password must also send it; Google-only accounts confirm by typing only.
- Refused while the wallet balance is above zero (`WALLET_BALANCE`) or any order as buyer or seller is not `completed`, `cancelled`, `refunded`, `payment_failed` or `expired` (`OPEN_ORDERS`). An `expired` direct order still blocks when the buyer reported a payment (`payment_reported_at` set) that the seller never confirmed (2026-12-09: expired orders used to block for good).
- The last admin cannot be deleted. Demo accounts are refused (they expire with their session).
- **Admin delete** (`DELETE /api/admin/users/:id`) keeps the same blocks. Since 2026-12-09 (DECISIONS 2026-12-09 App batch, decision 7) an admin may override an `OPEN_ORDERS` block, with `override: true` and a reason of at least 20 characters, only when the wallet balance is zero and every open order is unpaid: `requested`, `awaiting_payment`, or `expired` with no reported payment. The override cancels the `requested` and `awaiting_payment` orders in the same transaction, releases their reserved stock, tells the other party (in-app; guest buyers by email) and writes the audit action `user.delete.override` with the reason and the cancelled order ids. Any other open order (`pending`, `payment_reported`, `paid`, `confirmed`, `processing`, `shipped`, `delivered`, `disputed`, returns, or `expired` after a reported payment) and any wallet balance still block. Code: `backend/lib/adminDeletionOverride.ts`.
- After deletion the user cache is invalidated, sessions are revoked (when Redis is available), sockets are disconnected and the refresh cookie is cleared. The banned flag makes the auth middleware reject any token still held.

## Export

`GET /api/auth/me/export` returns JSON with the account (no password hash, OTP or tokens), profile, content, orders as buyer or seller, reviews, messages sent, businesses, showrooms, products, coupons, partnerships, return requests, wallet and wallet transactions, served as a download.

## Coverage (2026-12-20, audit NB-037)

Because the users row stays, `ON DELETE CASCADE` never runs on deletion. Every
column that refers to an account is now listed in `backend/lib/userDataMap.ts`
with what the export and deletion do with it and why (`delete`, `custom`,
`keep`). The database test `backend/test/db/auditMediumBatch14.db.test.js`
fails when a column with a foreign key to `users` is missing from the map. The
judgement calls are in `project-brain/DECISIONS.md`, 2026-12-20 (account data
map), Proposed.

## Not done

- No scheduled hard purge after the 7-year order retention; that needs a separate retention job. (Kept moderation evidence is purged by the `moderation-purge` job, `backend/lib/moderationRetention.ts`.)
- Messages other people sent to the deleted user stay in their conversations.
