# frontend-next/lib/serverText

## 1. What is this?

**Shared frontend library.** `serverText(t, message)` turns a known English sentence from the sign-in and sign-up API into the person's language.

## 2. Why does it exist?

Many of those answers have no error `code`, so the sentence itself is the only thing to match on. When an answer has a `code`, prefer that.

## 3. What does it do?

Looks `message` up among the values of `auth.server` in `locales/en.json`. Known: returns the translation. Unknown: returns `message` unchanged.
`test/auth/authLanguage.test.tsx` fails if the API's wording and `auth.server` drift apart.

## 4. What does it touch?

**Used by:** `views/Login.tsx`, `views/Register.tsx`, `views/ResetPassword.tsx`, `views/AccountSettings.tsx`, `components/auth/AgeAndTermsForm.tsx`

**Source:** `frontend-next/lib/serverText.ts`
