'use client';
/**
 * The whole phone sign-in screen, for WhatsApp (opened by the sign-in and sign-up pages) and for the page Telegram
 * sends people back to. After the number is proved: a new person gives a date of birth and accepts the Terms, a person
 * with two-factor sign-in gives their code, everyone else is in.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AuthLayout from '@/components/AuthLayout';
import GoogleSignupCompletion from '@/components/auth/GoogleSignupCompletion';
import MfaChallenge from '@/components/auth/MfaChallenge';
import PhoneSignInButtons from '@/components/auth/PhoneSignInButtons';
import WhatsAppSteps from '@/components/auth/WhatsAppSteps';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { destinationAfterSignIn } from '@/lib/afterSignIn';
import { serverText } from '@/lib/serverText';
import { finishTelegram, forgetJourney, phoneErrorText, telegramCanRetry, type PhoneJourney, type PhoneSignInResult } from '@/lib/phoneSignIn';

interface Props {
  journey: PhoneJourney;
  /** What Telegram sent back. Without it, this is a WhatsApp sign-in. */
  telegram?: { code: string | null; state: string | null };
  /** Back to the page that opened this, with a message to show if there is one. */
  onLeave: (message: string) => void;
}

export default function PhoneSignIn({ journey, telegram, onLeave }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { completeLogin } = useAuth();
  const [step, setStep] = useState<PhoneSignInResult | null>(null);
  const [error, setError] = useState('');
  const [canRetry, setCanRetry] = useState(false);
  const asked = useRef(false);

  const enter = useCallback(async () => {
    try {
      const signedIn = await completeLogin();
      forgetJourney();
      router.replace(await destinationAfterSignIn(signedIn?.id, journey.returnTo || '/feed'));
    } catch { setError(t('auth.sessionFailed', 'Could not start your session. Please try again.')); }
  }, [completeLogin, journey.returnTo, router, t]);

  const onResult = useCallback((result: PhoneSignInResult) => {
    setStep(result);
    if (!result.signup_required && !result.mfa_required) void enter();
  }, [enter]);

  useEffect(() => {
    if (!telegram || asked.current) return;
    asked.current = true; // the code works once
    const { code, state } = telegram;
    window.history.replaceState(null, '', window.location.pathname); // not kept in the history
    if (!code || !state) { setCanRetry(true); setError(t('phoneAuth.telegramCancelled')); return; }
    finishTelegram(code, state).then(onResult, (err: unknown) => { setCanRetry(telegramCanRetry(err)); setError(phoneErrorText(t, err)); });
  }, [onResult, t, telegram]);

  if (error) {
    return (
      <AuthLayout title={t('phoneAuth.notSignedIn')}>
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{serverText(t, error)}</p>
        {/suspended/i.test(error) && <p className="mt-3 text-sm"><Link href="/appeal" className="text-primary hover:underline">{t('auth.appealSuspension')}</Link></p>}
        {canRetry && (
          <div className="mt-4">
            <PhoneSignInButtons again options={{ telegram: true, whatsapp: false }} journey={journey} onWhatsApp={() => {}} onError={(message) => { if (message) setError(message); }} />
          </div>
        )}
        <button type="button" onClick={() => onLeave('')} className="mt-4 min-h-11 text-sm font-medium text-primary hover:underline">{t('phoneAuth.backToSignIn')}</button>
      </AuthLayout>
    );
  }
  if (step?.signup_required && step.signup_token) {
    return (
      <AuthLayout title={t('auth.registerTitle', 'Create account')}>
        <GoogleSignupCompletion
          signupToken={step.signup_token}
          phone={step.phone}
          onSignedIn={async () => {
            if (journey.refCode) await client.post('/api/referral/apply', { code: journey.refCode }).catch(() => {});
            await enter();
          }}
          onRestart={onLeave}
        />
      </AuthLayout>
    );
  }
  if (step?.mfa_required && step.mfa_token) {
    return (
      <AuthLayout title={t('auth.mfaTitle', 'Two-factor sign-in')} subtitle={t('auth.mfaSubtitle', "One more step to confirm it's you")}>
        <MfaChallenge mfaToken={step.mfa_token} onSignedIn={enter} onRestart={onLeave} />
      </AuthLayout>
    );
  }
  if (telegram || step) {
    return (
      <AuthLayout title={t('auth.signInTitle', 'Sign in')}>
        <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t('auth.signingIn', 'Signing in…')}</p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout compact title={t('phoneAuth.whatsapp')} subtitle={t('phoneAuth.noCode')}>
      <WhatsAppSteps onResult={onResult} onCancel={() => onLeave('')} />
    </AuthLayout>
  );
}
