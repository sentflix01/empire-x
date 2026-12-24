'use client';
/** The "Delete my account" window: what happens, a copy of the data first, then password and DELETE. */
import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { downloadMyData } from '@/lib/api/accountDeletion';
import { apiErrorBody, apiErrorMessage } from '@/lib/apiErrorMessage';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import DeletionSummary, { useDeletionSummary } from './DeletionSummary';

export default function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const check = useDeletionSummary(open);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [copy, setCopy] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');

  useEffect(() => {
    if (open) { setPassword(''); setConfirm(''); setError(''); setCopy('idle'); }
  }, [open]);

  const download = async () => {
    setCopy('busy');
    try { await downloadMyData(); setCopy('done'); } catch { setCopy('failed'); }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirm !== 'DELETE' || deleting || check.summary?.block) return;
    setDeleting(true);
    setError('');
    try {
      await client.delete('/api/auth/me', { data: { password: password || undefined, confirm } });
      onOpenChange(false);
      toast.success(t('accountDeletion.deleted', 'Your account was deleted.'));
      logout('/');
    } catch (err) {
      setError(apiErrorMessage(err, t('accountDeletion.deleteFailed', 'The account could not be deleted. Please contact support.')));
      if (apiErrorBody(err)?.status === 409) check.retry(); // an order or balance now stops it: show the way out
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next: boolean) => { if (!deleting) onOpenChange(next); }}>
      {/* Room at the bottom on phones, so the floating guide and assistant buttons never cover the last controls. */}
      <DialogContent className="max-h-[90dvh] overflow-y-auto pb-48 sm:pb-6">
        <DialogHeader>
          <DialogTitle>{t('accountDeletion.title', 'Delete your account?')}</DialogTitle>
          <DialogDescription>{t('accountDeletion.intro', 'This happens at once and cannot be undone.')}</DialogDescription>
        </DialogHeader>
        <DeletionSummary check={check} />
        <section aria-labelledby="delete-copy-title" className="space-y-2 rounded-xl border border-border p-3">
          <h3 id="delete-copy-title" className="text-sm font-semibold">{t('accountDeletion.downloadTitle', 'Keep a copy first')}</h3>
          <p className="text-sm text-muted-foreground">{t('accountDeletion.downloadBody', 'The file has your data and links to your photos. The links stop working after deletion, so save the photos you want to keep.')}</p>
          <Button type="button" variant="outline" onClick={() => { void download(); }} disabled={copy === 'busy'}>
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            {copy === 'busy' ? t('accountDeletion.downloading', 'Preparing your file…') : t('accountDeletion.download', 'Download my data')}
          </Button>
          <p role="status" className="text-sm empty:hidden">
            {copy === 'done' && t('accountDeletion.downloaded', 'Your data was downloaded.')}
            {copy === 'failed' && t('accountDeletion.downloadFailed', 'The download did not work. Please try again.')}
          </p>
        </section>
        <form onSubmit={remove} className="space-y-3">
          {check.summary?.has_password !== false && (
            <div className="space-y-1.5">
              <Label htmlFor="delete-password">{t('accountDeletion.password', 'Password')}</Label>
              <Input id="delete-password" type="password" autoComplete="current-password" value={password}
                aria-describedby={check.summary ? undefined : 'delete-password-help'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)} />
              {!check.summary && <p id="delete-password-help" className="text-xs text-muted-foreground">{t('accountDeletion.passwordHelp', 'Leave empty if you sign in with Google')}</p>}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm">{t('accountDeletion.confirm', 'Type DELETE to confirm')}</Label>
            <Input id="delete-confirm" value={confirm} autoComplete="off" autoCapitalize="characters"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirm(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>{t('accountDeletion.cancel', 'Cancel')}</Button>
            <Button type="submit" variant="destructive" disabled={confirm !== 'DELETE' || deleting || Boolean(check.summary?.block)}>
              {deleting ? t('accountDeletion.deleting', 'Deleting…') : t('accountDeletion.delete', 'Delete my account')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
