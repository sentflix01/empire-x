'use client';
/**
 * Date of birth and the Terms checkbox, sent together (decision 2026-12-09
 * "App batch", part 1). Used to finish a new Google sign-up and by accounts
 * made before the age check. The API decides the age; this form only checks
 * that a real date was chosen and the box ticked, and sends the Terms version
 * shown (lib/legalVersions.ts).
 */
import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DateOfBirthField, { type DateOfBirthProblem } from '@/components/auth/DateOfBirthField';
import { TERMS_VERSION } from '@/lib/legalVersions';
import { serverText } from '@/lib/serverText';

export interface AgeAndTermsAnswer {
  date_of_birth: string;
  accepted_terms_version: string;
}

export interface AgeAndTermsFormProps {
  id: string;
  submitLabel: string;
  /** Sends the answer. Throw to keep the form open; the caller shows the message through `error`. */
  onSubmit: (answer: AgeAndTermsAnswer) => Promise<void>;
  /** A message from the API, shown above the button. */
  error?: string;
}

export default function AgeAndTermsForm({ id, submitLabel, onSubmit, error }: AgeAndTermsFormProps) {
  const { t } = useTranslation();
  const [dob, setDob] = useState('');
  const [dobProblem, setDobProblem] = useState<DateOfBirthProblem>('missing');
  const [agreed, setAgreed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ dob?: string; terms?: string }>({});
  const [busy, setBusy] = useState(false);
  const dobRef = useRef<HTMLSelectElement | null>(null);
  const termsRef = useRef<HTMLInputElement | null>(null);

  const dobMessage = (problem: DateOfBirthProblem) => problem === 'missing'
    ? t('age.dobRequired', 'Choose your day, month and year of birth.')
    : problem === 'invalid' ? t('age.dobInvalid', 'That date does not exist. Check the day and month.') : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      dob: dobMessage(dobProblem),
      terms: agreed ? undefined : t('auth.termsRequired', 'Tick the box to agree to the Terms and Privacy Policy.'),
    };
    setFieldErrors(next);
    if (next.dob) { dobRef.current?.focus(); return; }
    if (next.terms) { termsRef.current?.focus(); return; }
    setBusy(true);
    try {
      await onSubmit({ date_of_birth: dob, accepted_terms_version: TERMS_VERSION });
    } catch {
      // The caller shows the API's message.
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-busy={busy}>
      <DateOfBirthField
        id={`${id}-dob`}
        firstSelectRef={dobRef}
        disabled={busy}
        error={fieldErrors.dob}
        onChange={(iso, problem) => {
          setDob(iso);
          setDobProblem(problem);
          if (fieldErrors.dob && !problem) setFieldErrors((f) => ({ ...f, dob: undefined }));
        }}
      />
      <div>
        <label className="flex min-h-11 items-start gap-3 cursor-pointer select-none">
          <input
            ref={termsRef}
            id={`${id}-terms`}
            type="checkbox"
            checked={agreed}
            disabled={busy}
            onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setFieldErrors((f) => ({ ...f, terms: undefined })); }}
            aria-invalid={fieldErrors.terms ? true : undefined}
            aria-describedby={fieldErrors.terms ? `${id}-terms-error` : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-input accent-primary"
          />
          <span className="text-sm text-muted-foreground leading-relaxed">
            {t('auth.agreePrefix', 'I agree to the')}{' '}
            <Link href="/service-agreement?tab=terms" target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} className="text-primary underline hover:no-underline">
              {t('auth.terms', 'Terms of Service')}
            </Link>{' '}
            {t('auth.and', 'and')}{' '}
            <Link href="/service-agreement?tab=privacy" target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} className="text-primary underline hover:no-underline">
              {t('auth.privacy', 'Privacy Policy')}
            </Link>
          </span>
        </label>
        {fieldErrors.terms && <p id={`${id}-terms-error`} role="alert" className="mt-1.5 text-sm text-destructive">{fieldErrors.terms}</p>}
      </div>
      {error && <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{serverText(t, error)}</div>}
      <Button type="submit" className="w-full h-11 font-medium" disabled={busy}>
        {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />{t('age.saving', 'Checking…')}</> : submitLabel}
      </Button>
    </form>
  );
}
