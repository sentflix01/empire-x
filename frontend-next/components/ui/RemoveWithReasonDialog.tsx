'use client';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage } from '@/lib/apiErrorMessage';

/** An admin takes something off a profile. The person gets the reason, so it is required (5 to 500 characters, as the server asks). */
export default function RemoveWithReasonDialog({ title, onClose, onRemove }: { title: string; onClose: () => void; onRemove: (reason: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) { setError(t('adminRemove.short')); document.getElementById('remove-reason')?.focus(); return; }
    setBusy(true);
    setError('');
    try { await onRemove(reason.trim()); onClose(); } catch (err) { setError(apiErrorMessage(err, t('adminRemove.failed'))); setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(open: boolean) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('adminRemove.hint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="remove-reason">{t('adminRemove.reason')}</Label>
            <Textarea id="remove-reason" value={reason} maxLength={500} rows={3} required className="mt-1" aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'remove-reason-error' : undefined} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)} />
            {error && <p id="remove-reason-error" role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t('credentials.cancel')}</Button>
            <Button type="submit" variant="destructive" disabled={busy}>{t('credentials.remove')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
