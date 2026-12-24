# NB-472 — How long to keep verification selfies and ID documents

Advice for the owner, 18 December 2026. Not legal advice: a lawyer should
review the chosen periods before the production clone launches (as for every
retention period in `docs/legal/PRIVACY_POLICY.md` §9).

**Status (18 Dec 2026):** the owner chose "Fix and use 30 days". Built in
`backend/lib/verificationRetention.ts` (daily `verification-cleanup` job),
`backend/db/migrate117.js` and the verification routes; see DECISIONS
2026-12-18 "Identity documents are deleted 30 days after the review decision
(NB-472)". The "Withdraw verification" button was added the same day (owner:
"Add withdraw button"; DECISIONS "People can withdraw identity
verification").

**Audit finding:** NB-472 (High, privacy; gates G2, G3; related NB-451, NB-218,
NB-566). Uploaded verification files that are never submitted, or are replaced
outside `/request`, are kept forever, including after account deletion.

## 1. Summary

There are two separate questions:

1. **A defect that needs no new decision.** Your accepted decision of
   2026-11-06 says that deleting an account deletes the person's identity
   documents. Today it deletes only the two files the latest request points
   to. Uploads that were never submitted (an abandoned form, a failed submit,
   a second try) are never deleted, by any job or by account deletion. Fixing
   this brings the code in line with what you already decided and with what
   the Privacy Policy promises. **I recommend fixing it now.**
2. **A retention period that is yours to decide.** Today a reviewed selfie and
   ID are kept until the account is deleted. The 2026-11-06 decision left
   "retention after review" open for you and counsel, and Privacy Policy §9
   already notes the recommendation "delete files after the review decision".
   **I recommend deleting the images 30 days after the decision**, keeping a
   short text record of the check, holding the images longer only when a
   fraud report or an appeal is open, and letting people withdraw their
   verification.

## 2. What the code does today (commit c6266270)

| Step | Code | What happens to the files |
|---|---|---|
| Upload | `POST /api/verification/documents`, `backend/routes/verification.ts:62-77` | Each file is stored privately under `verification/<user id>/` and its reference is returned. No row records the upload. |
| Submit | `POST /api/verification/request`, `verification.ts:79-125` | The two references are saved on the person's single `verification_requests` row. The files of the previous request are deleted. |
| Abandon, failed submit, second try | none | The uploaded files are referenced by nothing and are **never deleted**. The web form (`frontend-next/components/profile/VerificationRequest.tsx`) uploads both files before it submits, so a refused submit (for example "you already have a pending request") leaves two orphans. |
| Approve or reject | `PUT /:id/approve`, `PUT /:id/reject` | Files are kept. |
| Admin views the files | `GET /:id/documents` | 5-minute links. **Not written to the audit log**, and neither are approve and reject. |
| Account deletion | `backend/lib/accountData.ts:161-196` (`FILE_COLUMNS`, `collectUserFileRefs`) | Deletes only the two referenced files. **Orphans stay.** |
| Storage backup (once switched on) | `.github/workflows/storage-backup.yml` | Copies the private bucket to R2. A file deleted in Supabase leaves the backup after 14 days (`BACKUP_RETENTION_DAYS`). This already matches the backup period in the Privacy Policy. |

There is no way to withdraw verification without deleting the account,
although Privacy Policy §3 gives "consent (withdrawable)" as the legal basis
for verification.

## 3. Rules and standards that apply

- **Ethiopia, Personal Data Protection Proclamation No. 1321/2024.** Personal
  data may be kept only as long as necessary for its purpose (storage
  limitation). "Biometric data" is defined to include facial images, and
  biometric data is *sensitive personal data*. Sensitive data may be processed
  only under an exception, such as the person's consent, and a data protection
  impact assessment is expected when it is processed more than incidentally.
  A selfie kept for an ID check is therefore best treated as sensitive data.
  The official Amharic/English text should be checked by counsel; the
  secondary sources below agree on these points.
- **GDPR (the benchmark the Privacy Policy uses).** Art. 5(1)(c) data
  minimisation and (e) storage limitation; Art. 17 erasure; Art. 7(3)
  withdrawing consent must be as easy as giving it. Under Recital 51 a photo
  is special-category biometric data only when processed by specific
  technical means (face matching); our admins compare by eye, so the images
  are ordinary but highly sensitive identity data under the GDPR, and
  sensitive data under the Ethiopian law.
- **OWASP ASVS 5.0, V14 Data Protection:** sensitive data has a defined
  retention and is deleted when no longer needed.
- **Anti-money-laundering record keeping** (Ethiopia's AML/CFT Proclamation)
  applies to financial institutions and listed businesses. The verified badge
  is a trust signal, not a payment or KYC check, so no legal duty to keep the
  images for years appears to apply. **Counsel to confirm.** If the platform
  later holds customer money (the wallet), that changes and the KYC records of
  that flow would need their own schedule.

## 4. How similar platforms handle it

| Platform | What they say |
|---|---|
| Meta (Facebook, Instagram, Quest) | An uploaded ID is encrypted and stored for 30 days to confirm identity, not shown on the profile. Admin verification uses Persona; Meta does not copy the images. |
| Airbnb | The facial identifier used to match the selfie to the ID is deleted as soon as the match is complete; an optional cross-account template is deleted when consent is withdrawn, without losing the verified status. |
| Stripe Identity | Acts for the business; keeps images until the business deletes them (there is a redaction API); biometrics up to one year. Stripe itself may keep data longer where AML law requires. |

The common pattern for a badge-style check (Meta, Airbnb) is: keep the
images briefly, keep a record that the check happened, and let the person
withdraw. Long retention appears only where a law requires it (Stripe's AML
case).

## 5. Realistic scenarios, including abuse

| Scenario | Today | With the recommendation |
|---|---|---|
| Person starts verification and gives up | Selfie and ID kept forever | Deleted within 24 hours |
| Submit refused (pending request), person retries | Each try leaves two files forever | Orphans deleted within 24 hours |
| Person deletes their account | Orphans stay | Everything under `verification/<id>/` deleted |
| Approved, nothing goes wrong | Images kept for years | Images deleted after 30 days; badge and a text record stay |
| Rejected, person appeals or resubmits | Images kept | 30 days to appeal; then deleted, or replaced by the new request |
| Verified account later reported for impersonation or fraud | Images available | An admin places an evidence hold (existing `evidence_holds`) before the 30 days end; images kept until the hold is released |
| Storage key or bucket leaks | Every document ever uploaded is exposed | Only the last 30 days of reviews, plus held cases |
| An admin looks at IDs without a reason | Not recorded | Each view, approve and reject is written to the audit log (related fix) |
| Police or court request | Images available for years | Text record available; images only within 30 days or if held |
| Person wants the badge removed and the documents gone without deleting the account | Not possible | "Withdraw verification" removes the badge and deletes the images |

## 6. Options

| Option | What it does | For | Against |
|---|---|---|---|
| **A. Fix the defect only** | 24-hour sweep of unsubmitted uploads; account deletion deletes the whole `verification/<id>/` folder. Reviewed images kept until account deletion (today's rule). | No product change; closes NB-472 as written. | Sensitive images still kept for years without a need; does not match the "delete after review" recommendation already in the Privacy Policy. |
| **B. A + delete 30 days after the decision (recommended)** | A, plus: images deleted 30 days after approve or reject; a text record stays (type, decision, date, reviewer, which kind of ID); an evidence hold or open appeal keeps them longer; "Withdraw verification" for the person; audit log for view, approve, reject. | Matches Meta's 30 days and the storage-limitation rule; gives time for appeals and fraud reports; smallest exposure if storage leaks. | Re-verification needs new uploads; an old fraud case found after 30 days has only the text record. |
| C. Delete at the decision | A, plus images deleted the moment an admin decides. | Least data kept. | No time to appeal a rejection or to act on a quick fraud report; an admin mistake cannot be re-checked. |
| D. Keep for years (KYC style) | Keep images for 5 to 10 years after the account ends. | Most evidence. | No legal duty found for a badge; conflicts with storage limitation for sensitive data; largest breach impact. |

## 7. Recommendation: option B, built so it is easy to change

- **Unsubmitted uploads:** deleted 24 hours after upload.
- **Reviewed images:** deleted 30 days after the decision
  (`VERIFICATION_DOC_RETENTION_DAYS`, default 30, so counsel can change it
  without a code change).
- **Kept as a record (until the account is deleted):** verification type,
  decision, date, reviewing admin, which kind of ID was shown. No images, no
  ID number.
- **Longer only when needed:** an open evidence hold or an appeal keeps the
  images until it is resolved.
- **Withdraw:** a "Withdraw verification" button removes the badge and deletes
  the images at once.
- **Audit:** viewing the images, approving and rejecting are written to
  `audit_logs`.
- **Backups:** deleted images leave the R2 storage backup within 14 days, the
  backup period already in the Privacy Policy.

**How it would be built** (one change, with tests and docs):

1. Migration: a `verification_uploads` table (`ref`, `user_id`, `kind`,
   `created_at`, `submitted_at`); `documents_deleted_at` on
   `verification_requests`; `'verification_request'` added to the
   `evidence_holds.target_type` check. Additive and reversible.
2. `POST /documents` records the upload; `POST /request` marks it submitted.
3. A daily scheduled job (`verification-cleanup` in
   `.github/workflows/scheduled-jobs.yml`): deletes unsubmitted uploads older
   than 24 hours, and the images of decisions older than the retention period
   without an active hold.
4. Account deletion deletes every file under `verification/<user id>/`
   (a "list by prefix" call added to `backend/lib/privateFiles.ts`).
5. `DELETE /api/verification/me` (withdraw) and audit-log calls.
6. Docs: Privacy Policy §9 and the in-app notice
   (`frontend-next/views/ServiceAgreement.tsx`), `docs/backend/API.md`,
   `project-brain/DECISIONS.md`.

**How to reverse:** set `VERIFICATION_DOC_RETENTION_DAYS` to a very large
number to go back to "until the account is deleted"; the 24-hour orphan sweep
and the erasure fix should stay in any case, because they implement your
existing decision.

## 8. What I need from you

1. **Go ahead with the defect fix (option A part)?** It implements your
   2026-11-06 decision; I can do it now.
2. **Retention after the decision:** 30 days (recommended), delete at once,
   or keep until account deletion (today)?
3. **"Withdraw verification" button:** add it (recommended)?
4. **Counsel:** confirm that no AML/KYC record-keeping duty applies to the
   verified badge, and the period you choose, before the production clone
   launches.

## Sources

- Ethiopia PDP Proclamation 1321/2024: [official Negarit Gazeta PDF (ECA)](https://eca.et/wp-content/uploads/2024/10/personal_data_protection_proclamation_No_1321_2024.pdf);
  [English text (metaappz)](https://www.metaappz.com/References/ethiopian_laws/federal/pr_1321_2024/en/txt);
  [Mondaq business compliance guide](https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide);
  [Kiya Law legal update](https://kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/);
  [Mehrteab Leul legal update (PDF)](https://mehrteableul.com/wp/wp-content/uploads/2025/07/Data-Protection-Legal-Update.pdf)
- Meta: [Learn about ID verification for Meta Accounts](https://www.meta.com/help/quest/1266914157405903/);
  [Organization verification for admins (Persona)](https://developers.meta.com/horizon/resources/publish-organization-verification-admin/)
- Airbnb: [Help article 3564](https://www.airbnb.com/help/article/3564);
  [Submitting an ID for verification](https://www.airbnb.com/help/article/3033)
- Stripe: [Managing your ID verification information](https://support.stripe.com/questions/managing-your-id-verification-information);
  [Stripe Identity FAQ](https://support.stripe.com/questions/stripe-identity-faq);
  [Access verification results (redaction)](https://docs.stripe.com/identity/access-verification-results)
- GDPR Art. 5, 7(3), 17 and Recital 51; OWASP ASVS 5.0 V14.
- Repository: `project-brain/DECISIONS.md` 2026-11-06 ("Identity documents
  are private; viewable by admins only; kept until account deletion"),
  `docs/legal/PRIVACY_POLICY.md` §9, `backend/routes/verification.ts`,
  `backend/lib/accountData.ts`.
