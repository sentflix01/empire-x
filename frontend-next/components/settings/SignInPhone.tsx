'use client';
/**
 * For an account made with Telegram or WhatsApp: its private sign-in number, and a way to add an email so the account
 * can still be opened if the phone or the app is lost. Shows nothing for other accounts.
 */
import React, { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { phoneErrorText } from '@/lib/phoneSignIn';

export default function SignInPhone() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const phone = typeof user?.sign_in_phone === 'string' ? user.sign_in_phone : '';
  if (!phone) return null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await work(); } catch (err) { setError(phoneErrorText(t, err)); } finally { setBusy(false); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (!sentTo) {
        const address = email.trim().toLowerCase();
        await client.post('/api/auth/phone/add-email', { email: address });
        setSentTo(address); setCode('');
        return;
      }
      await client.post('/api/auth/phone/add-email/verify', { email: sentTo, code: code.trim() });
      toast.success(t('phoneAuth.emailAdded'));
      await refreshUser();
    });
  };

  return (
    <>
      <div className="px-4 py-3.5">
        <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">{t('phoneAuth.signInNumber')}</p>
        <p className="text-sm font-semibold">{phone}</p>
        <p className="text-xs text-muted-foreground">{t('phoneAuth.numberPrivate')}</p>
      </div>
      {!user?.email && (
        <form onSubmit={submit} className="space-y-2 px-4 py-3.5" noValidate aria-busy={busy}>
          <p className="text-sm font-semibold">{t('phoneAuth.addEmail')}</p>
          <p className="text-xs text-muted-foreground">{t('phoneAuth.addEmailWhy')}</p>
          <Label htmlFor="add-email" className="text-xs">{sentTo ? t('phoneAuth.codeFor', { email: sentTo }) : t('auth.email', 'Email')}</Label>
          {sentTo
            ? <Input key="code" id="add-email" className="h-11" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus aria-describedby={error ? 'add-email-error' : undefined} />
            : <Input key="email" id="add-email" className="h-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} aria-describedby={error ? 'add-email-error' : undefined} />}
          {error && <p id="add-email-error" role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="h-11" disabled={busy || (sentTo ? code.length < 6 : !email.trim())}>{sentTo ? t('phoneAuth.confirmEmail') : t('phoneAuth.sendCode')}</Button>
            {sentTo && <Button type="button" variant="ghost" className="h-11" disabled={busy} onClick={() => { setSentTo(''); setError(''); }}>{t('phoneAuth.changeEmail')}</Button>}
          </div>
        </form>
      )}
    </>
  );
}
