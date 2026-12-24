'use client';
import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { uploadFile } from '@/lib/uploadFile';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import SafeImage from '@/components/ui/SafeImage';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { isSamplePhoto } from '@/lib/samplePhotos';
import { samplePhotoCredit } from '@/lib/samplePhotoCredit';
import { photoFileProblem } from '@/lib/inlinePhotos';

/**
 * "Add photo" for website sections: pick a picture from the phone or computer,
 * it uploads and shows right away. Replaces pasting image addresses.
 * A template's sample photo is marked as an example to replace (owner
 * decision 10 Dec 2026): it cannot be published.
 */
export default function PhotoField({ id, label, value, onChange }: {
  id: string;
  label: string;
  value?: string;
  onChange: (url: string) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sample = isSamplePhoto(value);
  const credit = sample ? samplePhotoCredit(value) : null;

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    // Same checks as photos changed on the page in the Live preview (lib/inlinePhotos.ts).
    const problem = photoFileProblem(file);
    if (problem) { setError(t(problem)); return; }
    setBusy(true);
    try {
      onChange(await uploadFile(file));
    } catch (err) {
      setError(apiErrorMessage(err, t('studio.photo.uploadFailed')));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div>
      <input ref={input} id={id} type="file" accept="image/*" className="sr-only" aria-label={label}
        onChange={(e) => { void pick(e.target.files?.[0]); }} />
      {value ? (
        <div className="flex items-center gap-2">
          <SafeImage fill={false} width={64} height={64} src={value} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-border/60 object-cover" />
          <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={t('studio.photo.changeFor', { label })}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-secondary disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            {t('studio.photo.change')}
          </button>
          <button type="button" onClick={() => onChange('')} disabled={busy} aria-label={t('studio.removeSection', { name: label.toLowerCase() })}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive-subtle hover:text-destructive disabled:opacity-50">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={busy ? undefined : t('studio.photo.addFor', { label })}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/30 text-sm font-medium text-primary-subtle-foreground hover:bg-primary-subtle disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
          {busy ? t('studio.photo.uploading') : t('studio.photo.add')}
        </button>
      )}
      {sample && (
        <p className="mt-1.5 text-xs text-muted-foreground" data-testid="sample-photo">
          <span className="mr-1.5 inline-block rounded-full bg-warning-subtle px-2 py-0.5 font-semibold text-warning-subtle-foreground">{t('studio.photo.sampleBadge')}</span>
          <Trans i18nKey="studio.photo.sampleText" components={{ b: <span className="font-medium" /> }} />
          {credit && (
            <>{' '}
              {/* Trans puts the translated link text inside each <a> (jsx-a11y cannot see it). */}
              {/* eslint-disable jsx-a11y/anchor-has-content */}
              <Trans i18nKey={credit.license ? 'studio.photo.creditLicensed' : 'studio.photo.credit'}
                values={{ name: credit.name, license: credit.license, source: credit.source }} components={{
                  a: <a className="underline" target="_blank" rel="noopener noreferrer" href={credit.profileUrl} />,
                  l: credit.licenseUrl
                    ? <a className="underline" target="_blank" rel="license noopener noreferrer" href={credit.licenseUrl} />
                    : <span />,
                  s: <a className="underline" target="_blank" rel="noopener noreferrer" href={credit.sourceUrl} />,
                }} />
              {/* eslint-enable jsx-a11y/anchor-has-content */}
            </>
          )}
        </p>
      )}
      <p role="status" className="sr-only">{busy ? t('studio.photo.uploadingFor', { label: label.toLowerCase() }) : ''}</p>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
