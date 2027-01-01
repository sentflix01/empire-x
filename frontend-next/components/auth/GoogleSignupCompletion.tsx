'use client';
/**
 * Last step of a new Google or phone sign-up (decision 2026-12-09 "App batch", part 1).
 * POST /api/auth/google answered `signup_required` for a Google account with no
 * Nodbusiness account: nothing is created until the person gives a date of
 * birth and accepts the Terms here (POST /api/auth/google/complete). A new number
 * from Telegram or WhatsApp ends the same way (POST /api/auth/phone/complete).
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import client, { storeToken } from '@/lib/api/client';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { completePhoneSignup, phoneErrorText } from '@/lib/phoneSignIn';
import AgeAndTermsForm, { type AgeAndTermsAnswer } from '@/components/auth/AgeAndTermsForm';

export interface GoogleSignupCompletionProps {
  signupToken: string;
  email?: string;
  /** Set when the account is being made with a phone instead of Google. */
  phone?: string;
  /** The account exists and the session is stored: continue as after any sign-in. */
  onSignedIn: () => void | Promise<void>;
  /** The step expired or the account exists already: start over with Google. */
  onRestart: (message: string) => void;
}

export default function GoogleSignupCompletion({ signupToken, email, phone, onSignedIn, onRestart }: GoogleSignupCompletionProps) {
  const { t } = useTranslation();
  const [error, setError] = useState('');
  const [refused, setRefused] = useState('');

  const submit = async (answer: AgeAndTermsAnswer) => {
    setError('');
    try {
      if (phone) await completePhoneSignup(signupToken, answer);
      else {
        const res = await client.post<{ access_token?: string }>(
          '/api/auth/google/complete',
          { signup_token: signupToken, ...answer },
          { headers: { 'X-Account-Mode': 'real' } },
        );
        if (res.data.access_token) storeToken(res.data.access_token);
      }
      await onSignedIn();
    } catch (err) {
      const body = apiErrorBody(err);
      const message = phone ? phoneErrorText(t, err) : typeof body?.error === 'string' ? body.error : t('auth.googleFailed', 'Google sign-in failed. Please try email and password below.');
      if (body?.code === 'AGE_REQUIREMENT') setRefused(t('age.underAge', 'Sorry, you need to be 18 or older to use Nodbusiness.'));
      else if (body?.code === 'SIGNUP_TOKEN_EXPIRED' || body?.code === 'ACCOUNT_EXISTS') onRestart(message);
      else setError(message);
      throw err;
    }
  };

  if (refused) {
    return (
      <div className="space-y-4" data-page-guide="google-signup-refused">
        <p role="alert" className="rounded-lg bg-muted px-3 py-3 text-sm text-foreground">{refused}</p>
        <p className="text-sm text-muted-foreground">{t('age.noAccountCreated', 'No account was created and your date of birth was not saved.')}</p>
        <Link href="/" className="inline-block text-sm font-medium text-primary underline">{t('age.backHome', 'Back to the home page')}</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-page-guide="google-signup-complete">
      <div>
        <h2 className="text-base font-semibold">{t('age.googleTitle', 'One more step')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {phone ? t('phoneAuth.finishFor', { phone }) : email
            ? t('age.googleIntroEmail', { email, defaultValue: `Finish creating your account for ${email}.` })
            : t('age.googleIntro', 'Finish creating your account.')}
        </p>
      </div>
      <AgeAndTermsForm id="google-signup" submitLabel={t('auth.createAccount', 'Create account')} onSubmit={submit} error={error} />
    </div>
  );
}
