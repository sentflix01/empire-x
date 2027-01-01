'use client';
/**
 * /appeal — appeal a moderation decision without signing in (audit NB-012).
 * A suspended account cannot sign in, so the person proves their email with
 * a one-time code; the backend then gives a 30-minute token that only the
 * appeal endpoints accept. The answer to "send me a code" is the same whether
 * or not the address has an account. The token lives only in this page's
 * memory and is gone on reload.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2, Scale } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import DecisionList from '@/components/appeals/DecisionList';
import {
  APPEAL_WINDOW_DAYS, AppealRequestError, fetchMyDecisionsWithToken, requestAppealCode, submitAppealWithToken,
  verifyAppealCode, type MyDecision,
} from '@/lib/api/appeals';
import { takeAppealToken } from '@/lib/phoneSignIn';

type Step = 'email' | 'code' | 'decisions';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AppealPage() {
  const { t } = useTranslation();
  /** A known error code in the person's language, else what the server said, else `fallback`. */
  const message = (err: unknown, fallback: string) => {
    const said = err instanceof Error && err.message ? err.message : fallback;
    return err instanceof AppealRequestError ? t(`appeals.errors.${err.code}`, { defaultValue: said }) : said;
  };
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<MyDecision[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // A suspended person without an email has just proved who they are with Telegram or WhatsApp: no emailed code.
  useEffect(() => {
    const ready = takeAppealToken();
    if (!ready) return;
    fetchMyDecisionsWithToken(ready).then(
      (list) => { setDecisions(list); setToken(ready); setStep('decisions'); },
      () => { /* the email form stays */ },
    );
  }, []);

  const restart = (why: string) => {
    setToken(null); setDecisions([]); setCode(''); setStep('email'); setError(why);
  };

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!EMAIL_RE.test(address)) { setError(t('appeals.emailInvalid')); return; }
    setBusy(true); setError('');
    try {
      await requestAppealCode(address);
      setStep('code');
    } catch (err) {
      setError(message(err, t('appeals.codeSendFailed')));
    } finally { setBusy(false); }
  };

  const checkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setError(t('appeals.codeInvalid')); return; }
    setBusy(true); setError('');
    try {
      const { appeal_token } = await verifyAppealCode(email.trim(), code.trim());
      setDecisions(await fetchMyDecisionsWithToken(appeal_token));
      setToken(appeal_token);
      setStep('decisions');
    } catch (err) {
      setError(message(err, t('appeals.codeFailed')));
    } finally { setBusy(false); }
  };

  const onAppeal = async (decisionId: string, statement: string) => {
    if (!token) return;
    try {
      await submitAppealWithToken(token, decisionId, statement);
    } catch (err) {
      if (err instanceof AppealRequestError && err.status === 401) {
        restart(t('appeals.sessionEnded'));
        return;
      }
      throw new Error(message(err, t('appeals.sendFailed')), { cause: err });
    }
    toast.success(t('appeals.sentEmailToast'));
    setDecisions(await fetchMyDecisionsWithToken(token).catch(() => decisions));
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-5">
      <div className="flex items-center gap-2">
        <Scale className="w-5 h-5 text-primary" aria-hidden />
        <h1 data-page-guide="appeal-heading" className="font-bold text-xl leading-tight">{t('appeals.title')}</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('appeals.intro', { days: APPEAL_WINDOW_DAYS })}
      </p>

      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}

      {step === 'email' && (
        <form onSubmit={sendCode} className="space-y-3" noValidate>
          <div data-page-guide="appeal-email" className="space-y-1.5">
            <Label htmlFor="appeal-email">{t('appeals.emailLabel')}</Label>
            <Input id="appeal-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Button data-page-guide="appeal-send" type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}{t('appeals.emailMe')}</Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={checkCode} className="space-y-3" noValidate>
          <p className="text-sm" role="status">
            <Trans i18nKey="appeals.codeSent" values={{ email: email.trim() }} components={{ b: <strong /> }} />
          </p>
          <div data-page-guide="appeal-code" className="space-y-1.5">
            <Label htmlFor="appeal-code">{t('appeals.codeLabel')}</Label>
            <Input id="appeal-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}{t('appeals.continue')}</Button>
            <Button type="button" variant="ghost" onClick={() => { setStep('email'); setError(''); }} disabled={busy}>{t('appeals.anotherEmail')}</Button>
          </div>
        </form>
      )}

      {step === 'decisions' && <DecisionList decisions={decisions} onAppeal={onAppeal} />}

      <p className="text-xs text-muted-foreground">
        <Trans i18nKey="appeals.rights" components={{ a: <Link href="/community-guidelines" className="text-primary underline underline-offset-2" /> }} />
      </p>
    </div>
  );
}
