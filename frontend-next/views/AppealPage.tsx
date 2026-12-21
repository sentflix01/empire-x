'use client';
/**
 * /appeal — appeal a moderation decision without signing in (audit NB-012).
 * A suspended account cannot sign in, so the person proves their email with
 * a one-time code; the backend then gives a 30-minute token that only the
 * appeal endpoints accept. The answer to "send me a code" is the same whether
 * or not the address has an account. The token lives only in this page's
 * memory and is gone on reload.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/appeals';
import { toast } from 'sonner';
import { Loader2, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import DecisionList from '@/components/appeals/DecisionList';
import {
  APPEAL_WINDOW_DAYS, AppealRequestError, fetchMyDecisionsWithToken, requestAppealCode, submitAppealWithToken,
  verifyAppealCode, type MyDecision,
} from '@/lib/api/appeals';

type Step = 'email' | 'code' | 'decisions';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export default function AppealPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<MyDecision[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const restart = (why: string) => {
    setToken(null); setDecisions([]); setCode(''); setStep('email'); setError(why);
  };

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!EMAIL_RE.test(address)) { setError(t('appeals.badEmail')); return; }
    setBusy(true); setError('');
    try {
      await requestAppealCode(address);
      setStep('code');
    } catch (err) {
      setError(message(err, t('appeals.sendFailed')));
    } finally { setBusy(false); }
  };

  const checkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setError(t('appeals.badCode')); return; }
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
      throw err;
    }
    toast.success(t('appeals.sentEmail'));
    setDecisions(await fetchMyDecisionsWithToken(token).catch(() => decisions));
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-5">
      <div className="flex items-center gap-2">
        <Scale className="w-5 h-5 text-primary" aria-hidden />
        <h1 className="font-bold text-xl leading-tight">{t('appeals.pageTitle')}</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('appeals.pageIntro', { days: APPEAL_WINDOW_DAYS })}
      </p>

      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}

      {step === 'email' && (
        <form onSubmit={sendCode} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="appeal-email">{t('appeals.emailLabel')}</Label>
            <Input id="appeal-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}{t('appeals.emailCode')}</Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={checkCode} className="space-y-3" noValidate>
          <p className="text-sm" role="status">
            <Trans i18nKey="appeals.codeSent" values={{ email: email.trim() }} components={{ b: <strong /> }} />
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="appeal-code">{t('appeals.code')}</Label>
            <Input id="appeal-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}{t('appeals.continue')}</Button>
            <Button type="button" variant="ghost" onClick={() => { setStep('email'); setError(''); }} disabled={busy}>{t('appeals.otherEmail')}</Button>
          </div>
        </form>
      )}

      {step === 'decisions' && <DecisionList decisions={decisions} onAppeal={onAppeal} />}

      <p className="text-xs text-muted-foreground">
        <Trans i18nKey="appeals.rights" components={{ a: <Link href="/community-guidelines" className="text-primary hover:underline" /> }} />
      </p>
    </div>
  );
}
