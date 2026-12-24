'use client';
/**
 * Minimum-age screens (decision 2026-12-09 "App batch", part 1).
 *
 * - An account made before the age check (`needs_age_confirmation` from
 *   /api/auth/me) sees "Confirm your date of birth" instead of the page, and
 *   continues once the API accepts it. Until then the API answers every other
 *   request with 403 AGE_CONFIRMATION_REQUIRED.
 * - An account whose date of birth showed the person is under 18
 *   (`age_restricted`) sees a calm explanation and what is still possible:
 *   download their data, delete the account, contact support, sign out.
 *
 * The legal pages and the sign-in pages stay readable, so the Terms linked
 * from the form can be opened.
 */
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import '@/lib/english/auth';
import { Loader2, ShieldCheck } from 'lucide-react';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { CONTACT_EMAIL, mailto } from '@/lib/legalIdentity';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AgeAndTermsForm, { type AgeAndTermsAnswer } from '@/components/auth/AgeAndTermsForm';

/** Pages shown even while the age screen is pending: legal texts and the sign-in pages. */
const UNGATED_PREFIXES = [
  '/service-agreement', '/community-guidelines', '/login', '/register', '/forgot-password',
  '/reset-password', '/verify', '/auth/google/callback',
];

export function isUngatedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return UNGATED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}?`));
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <section aria-labelledby="age-gate-title" className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h1 id="age-gate-title" className="text-lg font-semibold">{title}</h1>
        </div>
        {children}
      </section>
    </main>
  );
}

export function ConfirmAgeScreen({ onConfirmed }: { onConfirmed: () => Promise<void> }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [error, setError] = useState('');

  const submit = async (answer: AgeAndTermsAnswer) => {
    setError('');
    try {
      await client.post('/api/auth/confirm-age', answer);
      await onConfirmed();
    } catch (err) {
      const body = apiErrorBody(err);
      // AGE_RESTRICTED: the reload below swaps in the restricted screen.
      if (body?.code === 'AGE_RESTRICTED') { await onConfirmed(); return; }
      setError(typeof body?.error === 'string' ? body.error : t('age.confirmFailed', 'We could not save that. Please try again.'));
      throw err;
    }
  };

  return (
    <Panel title={t('age.confirmTitle', 'Confirm your date of birth')}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t('age.confirmIntro', 'We now ask everyone for their date of birth before they continue. It takes a moment, and we keep only the year.')}
      </p>
      <AgeAndTermsForm id="age-confirm" submitLabel={t('age.continue', 'Continue')} onSubmit={submit} error={error} />
      <button type="button" onClick={() => logout('/')} className="mt-4 text-sm font-medium text-primary underline">
        {t('auth.logout', 'Log out')}
      </button>
    </Panel>
  );
}

export function AgeRestrictedScreen() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');

  const download = async () => {
    setExporting(true);
    setMessage('');
    try {
      const res = await client.get('/api/auth/me/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'my-nodbusiness-data.json'; a.click();
      URL.revokeObjectURL(url);
    } catch {
      setMessage(t('age.exportFailed', 'The download did not work. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setMessage('');
    try {
      await client.delete('/api/auth/me', { data: { password: password || undefined, confirm } });
      logout('/');
    } catch (err) {
      const body = apiErrorBody(err);
      setMessage(typeof body?.error === 'string' ? body.error : t('age.deleteFailed', 'The account could not be deleted. Please contact support.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Panel title={t('age.restrictedTitle', 'This account cannot be used')}>
      <div className="space-y-3 text-sm text-muted-foreground">
        <p>{t('age.underAge', 'Sorry, you need to be 18 or older to use Nodbusiness.')}</p>
        <p>{t('age.restrictedNext', 'You can download your data or delete the account now. If the date of birth you gave was a mistake, write to us and we will look at it.')}</p>
        <p>
          <a href={mailto('Account age check')} className="font-medium text-primary underline">{CONTACT_EMAIL}</a>
        </p>
      </div>
      <div className="mt-5 space-y-5">
        <Button type="button" variant="outline" className="w-full" onClick={() => { void download(); }} disabled={exporting}>
          {exporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
          {t('age.downloadData', 'Download my data')}
        </Button>
        <form onSubmit={remove} className="space-y-3" aria-labelledby="age-delete-title">
          <h2 id="age-delete-title" className="text-sm font-semibold">{t('age.deleteTitle', 'Delete my account')}</h2>
          <div>
            <Label htmlFor="age-delete-password">{t('age.deletePassword', 'Password (leave empty if you sign in with Google)')}</Label>
            <Input id="age-delete-password" type="password" autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} className="mt-1.5 h-11" />
          </div>
          <div>
            <Label htmlFor="age-delete-confirm">{t('age.deleteConfirm', 'Type DELETE to confirm')}</Label>
            <Input id="age-delete-confirm" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} className="mt-1.5 h-11" />
          </div>
          <Button type="submit" variant="destructive" className="w-full" disabled={confirm !== 'DELETE' || deleting}>
            {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {t('age.deleteButton', 'Delete my account')}
          </Button>
        </form>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <button type="button" onClick={() => logout('/')} className="text-sm font-medium text-primary underline">
          {t('auth.logout', 'Log out')}
        </button>
      </div>
    </Panel>
  );
}

/** Shows the age screens in place of the page when the signed-in account needs them. */
export default function AgeGate({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const pathname = usePathname();
  if (!isAuthenticated || !user || isUngatedPath(pathname)) return <>{children}</>;
  if (user.age_restricted) return <AgeRestrictedScreen />;
  if (user.needs_age_confirmation) return <ConfirmAgeScreen onConfirmed={refreshUser} />;
  return <>{children}</>;
}
