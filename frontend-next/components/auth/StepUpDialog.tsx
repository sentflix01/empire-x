'use client';
/**
 * StepUpDialog — asks the person to confirm it is them before a withdrawal
 * or a payment-account change (audit NB-315, NB-575; lib/stepUp.ts).
 *
 * Mounted once in app/providers.tsx. It registers itself as the prompt that
 * withStepUp opens, asks GET /api/auth/step-up which proof this account
 * gives (authenticator code, password, or an emailed code for accounts that
 * only use Google) and sends it to POST /api/auth/step-up.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, ShieldCheck } from 'lucide-react';
import client from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { registerStepUpPrompt } from '@/lib/stepUp';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Method = 'totp' | 'password' | 'email_code';
type Answer = { token: string; expiresIn: number } | null;

export default function StepUpDialog() {
  const { t } = useTranslation();
  const inputId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const resolver = useRef<((answer: Answer) => void) | null>(null);

  const finish = useCallback((answer: Answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setOpen(false);
    setValue('');
    setError(null);
    setCodeSent(false);
  }, []);

  useEffect(() => {
    registerStepUpPrompt(() => new Promise<Answer>((resolve) => {
      resolver.current?.(null);
      resolver.current = resolve;
      setMethod(null);
      setError(null);
      setOpen(true);
      client.get<{ method: Method }>('/api/auth/step-up')
        .then(({ data }) => setMethod(data.method))
        .catch((err) => setError(apiErrorMessage(err, t('stepUp.startFailed', 'Could not start the confirmation. Try again.'))));
    }));
    return () => registerStepUpPrompt(null);
  }, [t]);

  const sendCode = async () => {
    setBusy(true); setError(null);
    try {
      await client.post('/api/auth/step-up/email-code', {});
      setCodeSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, t('stepUp.sendFailed', 'We could not send the code. Try again shortly.')));
    }
    setBusy(false);
  };

  const confirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!method || !value.trim()) return;
    setBusy(true); setError(null);
    try {
      const body = method === 'password' ? { password: value } : { code: value.trim() };
      const { data } = await client.post<{ step_up_token: string; expires_in: number }>('/api/auth/step-up', body);
      finish({ token: data.step_up_token, expiresIn: data.expires_in });
    } catch (err) {
      setError(apiErrorMessage(err, t('stepUp.failed', 'That did not match. Try again.')));
    }
    setBusy(false);
  };

  const label = method === 'password'
    ? t('stepUp.passwordLabel', 'Your password')
    : method === 'totp'
      ? t('stepUp.totpLabel', 'Code from your authenticator app, or a recovery code')
      : t('stepUp.emailLabel', 'Code we emailed you');

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) finish(null); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            {t('stepUp.title', 'Confirm it is you')}
          </DialogTitle>
          <DialogDescription>
            {t('stepUp.intro', 'This changes where money goes, so we check it is really you. You will not be asked again for 10 minutes.')}
          </DialogDescription>
        </DialogHeader>
        {!method && !error && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t('common.loading', 'Loading...')}
          </p>
        )}
        {method && (
          <form onSubmit={confirm} className="space-y-3">
            {method === 'email_code' && !codeSent ? (
              <Button type="button" className="w-full rounded-full" onClick={sendCode} disabled={busy}>
                {t('stepUp.sendCode', 'Email me a code')}
              </Button>
            ) : (
              <>
                {method === 'email_code' && (
                  <p className="text-sm text-muted-foreground" role="status">{t('stepUp.codeSent', 'We sent a 6-digit code to your email. It works for 10 minutes.')}</p>
                )}
                <label htmlFor={inputId} className="block text-sm font-medium">{label}</label>
                <input
                  id={inputId}
                  type={method === 'password' ? 'password' : 'text'}
                  inputMode={method === 'password' ? undefined : 'numeric'}
                  autoComplete={method === 'password' ? 'current-password' : 'one-time-code'}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the dialog the user opened (audit NB-070)
                    autoFocus
                />
              </>
            )}
            {error && <p id={errorId} className="text-sm text-destructive" role="alert">{error}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="rounded-full" onClick={() => finish(null)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              {!(method === 'email_code' && !codeSent) && (
                <Button type="submit" className="rounded-full" disabled={busy || !value.trim()}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                  {t('stepUp.confirm', 'Confirm')}
                </Button>
              )}
            </DialogFooter>
          </form>
        )}
        {!method && error && (
          <>
            <p className="text-sm text-destructive" role="alert">{error}</p>
            <DialogFooter>
              <Button type="button" variant="outline" className="rounded-full" onClick={() => finish(null)}>{t('common.cancel', 'Cancel')}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
