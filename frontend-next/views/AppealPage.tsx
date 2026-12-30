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
    if (!EMAIL_RE.test(address)) { setError('Enter an email like name@example.com.'); return; }
    setBusy(true); setError('');
    try {
      await requestAppealCode(address);
      setStep('code');
    } catch (err) {
      setError(message(err, 'Could not send the code. Try again.'));
    } finally { setBusy(false); }
  };

  const checkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setError('Enter the 6-digit code from the email.'); return; }
    setBusy(true); setError('');
    try {
      const { appeal_token } = await verifyAppealCode(email.trim(), code.trim());
      setDecisions(await fetchMyDecisionsWithToken(appeal_token));
      setToken(appeal_token);
      setStep('decisions');
    } catch (err) {
      setError(message(err, 'That code did not work. Try again.'));
    } finally { setBusy(false); }
  };

  const onAppeal = async (decisionId: string, statement: string) => {
    if (!token) return;
    try {
      await submitAppealWithToken(token, decisionId, statement);
    } catch (err) {
      if (err instanceof AppealRequestError && err.status === 401) {
        restart('Your session ended. Request a new code to continue.');
        return;
      }
      throw err;
    }
    toast.success('Appeal sent. We will email you the outcome.');
    setDecisions(await fetchMyDecisionsWithToken(token).catch(() => decisions));
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-5">
      <div className="flex items-center gap-2">
        <Scale className="w-5 h-5 text-primary" aria-hidden />
        <h1 data-page-guide="appeal-heading" className="font-bold text-xl leading-tight">Appeal a moderation decision</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        If we removed your content, warned you or suspended your account and you think we got it wrong, you can
        appeal each decision once within {APPEAL_WINDOW_DAYS} days. Where possible, a different person reviews it. This page works
        while your account is suspended. If you can sign in, you can also appeal from Privacy &amp; Security → Account standing.
      </p>

      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}

      {step === 'email' && (
        <form onSubmit={sendCode} className="space-y-3" noValidate>
          <div data-page-guide="appeal-email" className="space-y-1.5">
            <Label htmlFor="appeal-email">Email address of your account</Label>
            <Input id="appeal-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Button data-page-guide="appeal-send" type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}Email me a code</Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={checkCode} className="space-y-3" noValidate>
          <p className="text-sm" role="status">
            If an appeal is possible for this address, we have emailed a 6-digit code to <strong>{email.trim()}</strong>. It expires in 10 minutes.
          </p>
          <div data-page-guide="appeal-code" className="space-y-1.5">
            <Label htmlFor="appeal-code">Code</Label>
            <Input id="appeal-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-1 animate-spin" aria-hidden />}Continue</Button>
            <Button type="button" variant="ghost" onClick={() => { setStep('email'); setError(''); }} disabled={busy}>Use another email</Button>
          </div>
        </form>
      )}

      {step === 'decisions' && <DecisionList decisions={decisions} onAppeal={onAppeal} />}

      <p className="text-xs text-muted-foreground">
        Read how we enforce the rules in the <Link href="/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.
        Appealing does not affect your right to go to court or to a regulator.
      </p>
    </div>
  );
}
