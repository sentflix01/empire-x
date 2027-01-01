# frontend-next/lib/serverText

## 1. What is this?

**Shared frontend library.** Turns a known English sentence from the sign-in, sign-up and chat API into the person's language.

- `serverText(t, message)`: for a component that already has the sentence.
- `apiErrorText(err, fallback)`: like `apiErrorMessage`, then translated when the sentence is known. Used for chat notices.

## 2. Why does it exist?

Many of those answers have no error `code`, so the sentence itself is the only thing to match on. When an answer has a `code`, prefer that.

## 3. What does it do?

Looks the sentence up among the values of `auth.server` and `messages.server` in `locales/en.json`. Known: returns the translation. Unknown: returns it unchanged.
`test/auth/authLanguage.test.tsx` and `test/messaging/messagesLanguage.test.tsx` fail if the API's wording and these lists drift apart.

## 4. What does it touch?

**Used by:** `views/Login.tsx`, `views/Register.tsx`, `views/ResetPassword.tsx`, `views/AccountSettings.tsx`, `views/ChatRoom.tsx`, `views/ChatMembers.tsx`, `components/auth/AgeAndTermsForm.tsx`, `components/messaging/{Inbox,CreateGroupDialog,QuickReplies}.tsx`

**Source:** `frontend-next/lib/serverText.ts`
