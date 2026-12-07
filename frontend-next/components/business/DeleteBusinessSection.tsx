'use client';
/**
 * "Delete this business" on the Edit Business page. The owner types the
 * business name to confirm, because the website goes with it and it cannot be
 * undone. The API keeps orders and refuses businesses with paid receipts.
 */
import React, { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import client from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Props {
  businessId: string;
  businessName: string;
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export default function DeleteBusinessSection({ businessId, businessName }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const canDelete = !!businessName.trim() && sameName(typed, businessName);

  const remove = async () => {
    if (!canDelete || busy) return;
    setBusy(true);
    try {
      await client.delete(`/api/businesses/${businessId}`);
      toast.success(t('businessForm.deleted'));
      setOpen(false);
      router.replace('/profile?view=business');
      router.refresh();
    } catch (e) {
      const code = e && typeof e === 'object' ? (e as { code?: unknown }).code : undefined;
      toast.error(code === 'BUSINESS_HAS_PAYMENTS' ? t('businessForm.deleteHasPayments') : t('businessForm.deleteFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className="rounded-xl border border-destructive/40 p-4 mt-6">
      <h2 id={`${inputId}-title`} className="text-sm font-semibold text-destructive">{t('businessForm.deleteTitle')}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{t('businessForm.deleteHint')}</p>
      <Button
        type="button"
        variant="outline"
        className="mt-3 rounded-full border-destructive/50 text-destructive hover:bg-destructive/10"
        onClick={() => { setTyped(''); setOpen(true); }}
      >
        <Trash2 className="w-4 h-4 mr-1" aria-hidden="true" /> {t('businessForm.deleteButton')}
      </Button>

      <AlertDialog open={open} onOpenChange={(next: boolean) => { if (!busy) setOpen(next); }}>
        <AlertDialogContent>
          <form onSubmit={(e) => { e.preventDefault(); void remove(); }}>
            <AlertDialogHeader className="">
              <AlertDialogTitle>{t('businessForm.deleteConfirmTitle', { name: businessName })}</AlertDialogTitle>
              <AlertDialogDescription>{t('businessForm.deleteConfirmDescription')}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="my-4">
              <Label htmlFor={inputId}>{t('businessForm.deleteConfirmLabel')}</Label>
              <Input
                id={inputId}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={businessName}
                autoComplete="off"
                className="mt-1 h-11"
              />
            </div>
            <AlertDialogFooter className="">
              <AlertDialogCancel type="button" disabled={busy}>{t('common.cancel', { defaultValue: 'Cancel' })}</AlertDialogCancel>
              <Button type="submit" disabled={!canDelete || busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {busy ? '…' : t('businessForm.deleteConfirm')}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
