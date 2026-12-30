'use client';
/**
 * Two-factor sign-in settings (audit F-017): turn it on with an
 * authenticator app, save recovery codes, replace them, or turn it off.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, ChevronRight, Loader2, Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/apiErrorMessage';

interface Status { enabled: boolean; pending: boolean; recovery_codes_left: number; setup_allowed: boolean; required: boolean; has_password: boolean }
type Step = 'idle' | 'password' | 'scan' | 'codes' | 'disable' | 'regenerate';

const field = 'w-full h-11 px-3 text-sm bg-secondary/50 border border-border/50 rounded-xl outline-none focus:ring-1 focus:ring-primary/40';
const primaryBtn = 'w-full h-11 bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-foreground text-sm font-semibold rounded-xl transition-colors';
const quietBtn = 'w-full h-11 border border-border/60 hover:bg-secondary/60 text-sm font-semibold rounded-xl transition-colors';

export default function TwoFactorSettings() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [step, setStep] = useState<Step>('idle');
  const [password, setPassword] = useState('');
  // Accounts with no password (Google sign-in) confirm with an emailed code instead (QA pass 3, T-24).
  const [emailCode, setEmailCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setStatus((await client.get('/api/auth/mfa/status')).data as Status); } catch { setStatus(null); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const reset = () => { setStep('idle'); setPassword(''); setEmailCode(''); setEmailSent(false); setCode(''); setSetup(null); };
  const confirmBody = () => ({ password: password || undefined, email_code: emailCode.replace(/\D/g, '') || undefined });

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try { await fn(); } catch (err) { toast.error(apiErrorMessage(err, fallback)); } finally { setBusy(false); }
  };

  const start = () => run(async () => {
    const { data } = await client.post('/api/auth/mfa/setup', confirmBody());
    setSetup(data as { secret: string; otpauth_url: string });
    setPassword(''); setEmailCode(''); setEmailSent(false); setStep('scan');
  }, t('mfa.startFailed'));

  const sendEmailCode = () => run(async () => {
    await client.post('/api/auth/mfa/email-code');
    setEmailSent(true);
    toast.success(t('mfa.emailCodeSent'));
  }, t('mfa.emailCodeFailed'));

  const confirmCode = () => run(async () => {
    const { data } = await client.post('/api/auth/mfa/enable', { code: code.replace(/\D/g, '') });
    setRecoveryCodes((data as { recovery_codes: string[] }).recovery_codes);
    setCode(''); setSetup(null); setStep('codes');
    toast.success(t('mfa.turnedOn'));
    await load();
  }, t('mfa.wrongCode'));

  const turnOff = () => run(async () => {
    await client.post('/api/auth/mfa/disable', { ...confirmBody(), code: code.trim() });
    toast.success(t('mfa.turnedOff'));
    reset(); await load();
  }, t('mfa.turnOffFailed'));

  const regenerate = () => run(async () => {
    const { data } = await client.post('/api/auth/mfa/recovery-codes', { code: code.replace(/\D/g, '') });
    setRecoveryCodes((data as { recovery_codes: string[] }).recovery_codes);
    setCode(''); setStep('codes');
    await load();
  }, t('mfa.wrongCode'));

  const codesText = recoveryCodes.join('\n');
  const copyCodes = async () => {
    try { await navigator.clipboard.writeText(codesText); toast.success(t('mfa.copied')); } catch { toast.error(t('mfa.copyFailed')); }
  };
  const downloadCodes = () => {
    const url = URL.createObjectURL(new Blob([`${t('mfa.fileHeader')}\n${t('mfa.fileNote')}\n\n${codesText}\n`], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'nodbusiness-recovery-codes.txt'; a.click();
    URL.revokeObjectURL(url);
  };

  if (!status || (!status.setup_allowed && !status.enabled)) return null;

  const subtitle = status.enabled
    ? t('mfa.onCodesLeft', { count: status.recovery_codes_left })
    : status.required ? t('mfa.requiredAdmins') : t('mfa.offHint');

  const passwordField = status.has_password && (
    <div data-page-guide="page-form">
      <label htmlFor="mfa-password" className="text-xs font-medium text-muted-foreground">{t('mfa.yourPassword')}</label>
      <input id="mfa-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} mt-1`} />
    </div>
  );
  const emailField = !status.has_password && (
    <div data-page-guide="page-form" className="space-y-2">
      <p className="text-sm text-muted-foreground">{t('mfa.emailCodeIntro')}</p>
      <button type="button" onClick={() => void sendEmailCode()} disabled={busy} className={quietBtn}>
        {emailSent ? t('mfa.emailCodeAgain') : t('mfa.emailMeCode')}
      </button>
      {emailSent && (
        <div>
          <label htmlFor="mfa-email-code" className="text-xs font-medium text-muted-foreground">{t('mfa.emailCodeLabel')}</label>
          <input id="mfa-email-code" value={emailCode} onChange={(e) => setEmailCode(e.target.value)} inputMode="numeric"
            autoComplete="one-time-code" maxLength={7} placeholder="123456" className={`${field} mt-1 font-mono tracking-widest`} />
        </div>
      )}
    </div>
  );
  /** The password, or for an account without one the emailed code, has been entered. */
  const identityReady = status.has_password ? Boolean(password) : emailCode.replace(/\D/g, '').length === 6;
  const codeField = (label: string, allowRecovery: boolean) => (
    <div data-page-guide="page-form">
      <label htmlFor="mfa-settings-code" className="text-xs font-medium text-muted-foreground">{label}</label>
      <input id="mfa-settings-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode={allowRecovery ? 'text' : 'numeric'}
        autoComplete="one-time-code" maxLength={allowRecovery ? 32 : 7} placeholder={allowRecovery ? t('mfa.codeOrRecoveryPlaceholder') : '123456'}
        className={`${field} mt-1 font-mono tracking-widest`} />
    </div>
  );

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden mt-2">
      <button data-page-guide="settings-two-factor" type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}
        className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors">
        <div className="w-9 h-9 rounded-xl bg-success-subtle flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4 text-success" aria-hidden="true" />
        </div>
        <div className="flex-1 text-left">
          <p className="text-sm font-semibold">{t('mfa.title')}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true" />
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 space-y-3 border-t border-border/40">
          {step === 'codes' && (
            <>
              <p className="text-sm">{t('mfa.saveCodes')}</p>
              <ul className="grid grid-cols-2 gap-2 rounded-xl bg-secondary/50 p-3 font-mono text-sm" aria-label={t('mfa.recoveryCodes')}>
                {recoveryCodes.map((c) => <li key={c}>{c}</li>)}
              </ul>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copyCodes} className={quietBtn}><Copy className="mr-1.5 inline h-4 w-4" aria-hidden="true" />{t('common.copy')}</button>
                <button type="button" onClick={downloadCodes} className={quietBtn}><Download className="mr-1.5 inline h-4 w-4" aria-hidden="true" />{t('mfa.download')}</button>
              </div>
              <button type="button" onClick={() => { setRecoveryCodes([]); reset(); }} className={primaryBtn}>{t('mfa.savedThem')}</button>
            </>
          )}

          {step === 'idle' && !status.enabled && (
            <>
              <p className="text-sm text-muted-foreground">{t('mfa.intro')}</p>
              <button type="button" onClick={() => setStep('password')} disabled={busy} className={primaryBtn}>{t('mfa.turnOn')}</button>
            </>
          )}

          {step === 'password' && (
            <form onSubmit={(e) => { e.preventDefault(); void start(); }} className="space-y-3">
              {passwordField}
              {emailField}
              <button type="submit" data-page-guide="page-form-save" disabled={busy || !identityReady} className={primaryBtn}>{busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" aria-hidden="true" /> : t('checkout.continue')}</button>
              <button type="button" onClick={reset} className={quietBtn}>{t('common.cancel')}</button>
            </form>
          )}

          {step === 'scan' && setup && (
            <form onSubmit={(e) => { e.preventDefault(); void confirmCode(); }} className="space-y-3">
              <p className="text-sm">{t('mfa.step1')}</p>
              <div data-page-guide="page-form" className="mx-auto w-fit rounded-xl bg-white p-3">
                <QRCodeSVG value={setup.otpauth_url} size={176} level="M" title={t('mfa.qrTitle')} />
              </div>
              <p className="text-xs text-muted-foreground">
                <Trans i18nKey="mfa.cantScan" values={{ key: setup.secret.match(/.{1,4}/g)?.join(' ') }} components={{ b: <span className="break-all font-mono text-foreground" /> }} />
              </p>
              <p className="text-sm">{t('mfa.step2')}</p>
              {codeField(t('mfa.codeFromApp'), false)}
              <button type="submit" data-page-guide="page-form-save" disabled={busy || code.replace(/\D/g, '').length !== 6} className={primaryBtn}>{busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" aria-hidden="true" /> : t('mfa.turnOn')}</button>
              <button type="button" onClick={reset} className={quietBtn}>{t('common.cancel')}</button>
            </form>
          )}

          {step === 'idle' && status.enabled && (
            <div className="grid gap-2">
              <button type="button" onClick={() => setStep('regenerate')} className={quietBtn}>{t('mfa.newCodes')}</button>
              {status.required
                ? <p className="text-xs text-muted-foreground">{t('mfa.adminsMustKeep')}</p>
                : <button type="button" onClick={() => setStep('disable')} className={`${quietBtn} text-destructive`}>{t('mfa.turnOff')}</button>}
            </div>
          )}

          {step === 'regenerate' && (
            <form onSubmit={(e) => { e.preventDefault(); void regenerate(); }} className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('mfa.oldCodesStop')}</p>
              {codeField(t('mfa.codeFromApp'), false)}
              <button type="submit" data-page-guide="page-form-save" disabled={busy || code.replace(/\D/g, '').length !== 6} className={primaryBtn}>{t('mfa.createCodes')}</button>
              <button type="button" onClick={reset} className={quietBtn}>{t('common.cancel')}</button>
            </form>
          )}

          {step === 'disable' && (
            <form onSubmit={(e) => { e.preventDefault(); void turnOff(); }} className="space-y-3">
              {passwordField}
              {emailField}
              {codeField(t('mfa.codeOrRecovery'), true)}
              <button type="submit" data-page-guide="page-form-save" disabled={busy || !code.trim() || !identityReady} className={`${primaryBtn} bg-destructive hover:bg-destructive/90`}>{t('mfa.turnOffFull')}</button>
              <button type="button" onClick={reset} className={quietBtn}>{t('common.cancel')}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
