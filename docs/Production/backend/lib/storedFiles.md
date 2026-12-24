# backend/lib/storedFiles

## 1. What is this?

**Shared backend library.** Deletes the files a person uploaded, given the references stored in their rows:
private refs (`private:…`) and public upload URLs.

## 2. Why does it exist?

Account deletion must delete the person's files (audit F-014), and the daily purge deletes files of removed content. Rows such as a post's `image_url` accept any URL, so a URL in a
person's rows does not prove they uploaded it. Before this check, deleting an account could delete someone else's
photo that the person had referenced (audit NB-576).

## 3. What does it do?

`deleteStoredFiles(refs, ownership?)` deletes each reference once and never throws. It returns
`{ deleted, external, failed }`.
- With `ownership.ownerId` (account deletion) or `ownership.owners` (purge, per reference), a public URL is deleted
  only if `uploaded_files` names that account (`lib/uploadLedger.ts`). Anything else is kept and counted as `external`.
- With `ownerId`, a file that other content still uses also stays (`lib/fileUses.ts`), and its record moves to the
  account that uses it. Identity documents (`private:verification/…`) skip this check and always go.
- If the ledger cannot be read, every public file is kept and counted as `failed`. If the check for other uses fails, those files are kept
  and counted as `failed`.
- The ledger row of each deleted file is removed, so no link to an erased account stays behind.
- `onResult` tells the caller what happened to each reference: `deleted`, `kept`, `evidence` (only a kept record of the
  person needs it, for now) or `failed`.
- Without `ownership` (a replaced verification document), files are deleted without these checks.

## 4. What does it touch?

**Source:** `backend/lib/storedFiles.ts`. **Used by:** `lib/accountErasure.ts` (account deletion,
`ownerId`), `lib/moderationRetention.ts` (`owners`: the authors of the removed content), `routes/verification.ts`.
**Tests:** `backend/__tests__/accountFileDeletion.test.ts`, `backend/test/db/uploadOwnership.db.test.js`.
