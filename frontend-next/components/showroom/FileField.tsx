'use client';
import React, { useRef, useState } from 'react';
import { FileText, FileUp, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { uploadFile } from '@/lib/uploadFile';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { siteFile } from '@/lib/siteFiles';

/** The server's limit (backend/middleware/upload.ts, MAX_FILE_SIZE_MB). */
const MAX_BYTES = 10 * 1024 * 1024;

/** "Add file" for the Downloads section: a PDF or a photo, uploaded at once. */
export default function FileField({ id, label, value, onChange }: { id: string; label: string; value?: string; onChange: (url: string) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = siteFile(value);

  const pick = async (f?: File) => {
    if (!f) return;
    setError('');
    if (f.type !== 'application/pdf' && !f.type.startsWith('image/')) { setError(t('studio.file.wrongType')); return; }
    if (f.size > MAX_BYTES) { setError(t('studio.file.tooBig')); return; }
    setBusy(true);
    try { onChange(await uploadFile(f)); } catch (err) { setError(apiErrorMessage(err, t('studio.file.failed'))); } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const small = 'inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-secondary disabled:opacity-50';
  return (
    <div>
      <input ref={input} id={id} type="file" accept="application/pdf,image/*" className="sr-only" aria-label={label} onChange={(e) => { void pick(e.target.files?.[0]); }} />
      {file ? (
        <div className="flex flex-wrap items-center gap-2">
          <a href={file.url} target="_blank" rel="noopener noreferrer" className={small}>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />{t('studio.file.open', { kind: file.kind })}
          </a>
          <button type="button" className={small} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}{t('studio.file.change')}
          </button>
          <button type="button" disabled={busy} onClick={() => onChange('')} aria-label={t('studio.file.remove')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive-subtle hover:text-destructive disabled:opacity-50">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/30 text-sm font-medium text-primary-subtle-foreground hover:bg-primary-subtle disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileUp className="h-4 w-4" aria-hidden="true" />}
          {busy ? t('studio.photo.uploading') : t('studio.file.add')}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
