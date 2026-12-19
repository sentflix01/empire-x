# backend/lib/storedFiles

## 1. What is this?

**Shared backend library.** Deletes the files a person uploaded, given the references stored in their rows:
private refs (`private:…`) and public upload URLs.

## 2. Why does it exist?

Account deletion must delete the person's files (audit F-014), and the retention jobs delete files of reviewed
verification requests and of purged removed content. Rows such as a post's `image_url` accept any URL, so a URL in a
person's rows does not prove they uploaded it. Until 19 Dec 2026, deleting an account could delete someone else's
photo that the person had referenced (audit NB-576).

## 3. What does it do?

`deleteStoredFiles(refs, ownership?)` deletes each reference once and never throws. It returns
`{ deleted, external, failed }`.
- Private refs are deleted. The app creates them only in the owner's own folder.
- When `ownership.ownerId` (every ref) or `ownership.owners` (per ref) is given, a public URL is deleted only if
  `uploaded_files` names that account (`lib/uploadLedger.ts`). Anything else is kept and counted as `external`.
  If the ledger cannot be read, every public file is kept.
- The ledger row of each deleted file is removed, so no link to an erased account stays behind.
- Without `ownership` (verification legacy URLs), public files are deleted as before.

## 4. What does it touch?

**Source:** `backend/lib/storedFiles.ts`. **Used by:** `routes/auth.ts` and `routes/admin.ts` (account deletion,
`ownerId`), `lib/moderationRetention.ts` (`owners`: the removed content's author), `lib/verificationRetention.ts`,
`routes/verification.ts`. **Tests:** `backend/__tests__/accountFileDeletion.test.ts`,
`backend/test/db/auditMediumBatch3.db.test.js`.
