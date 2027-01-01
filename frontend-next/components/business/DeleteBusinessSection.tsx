'use client';
/**
 * "Delete this business" on the Edit Business page (decision 2026-12-08).
 *
 * - A fresh business (no customer activity) is deleted here: the owner types
 *   the business name to confirm.
 * - An active business is closed through a request reviewed by the
 *   Nodbusiness team. The owner writes the reason and, in the same form, the
 *   announcement their customers receive if the request is approved.
 * - A request in progress shows its status: pending (can be withdrawn),
 *   approved (closing date), or rejected (the team's note).
 *
 * The API decides what is allowed; this only presents it.
 */
import React, { useCallback, useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

interface Props {
  businessId: string;
  businessName: string;
}

export type BusinessActivity = Record<
  'orders' | 'open_orders' | 'reviews' | 'listings' | 'paid_plan' | 'customer_messages'
  | 'newsletter_signups' | 'waiting_list' | 'wishlist_saves' | 'partnerships' | 'integrations', number
>;

interface DeletionRequest {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
  review_note: string | null;
  closes_at: string | null;
  created_at: string;
}

interface DeletionStatus {
  fresh: boolean;
  activity: BusinessActivity;
  closing_days: number;
  request: DeletionRequest | null;
}

const REASONS = ['closing', 'duplicate', 'rebranding', 'moving', 'other'] as const;
const ACTIVITY_ORDER: Array<keyof BusinessActivity> = [
  'orders', 'open_orders', 'reviews', 'listings', 'paid_plan', 'customer_messages',
  'newsletter_signups', 'waiting_list', 'wishlist_saves', 'partnerships', 'integrations',
];

const EMPTY_ACTIVITY: BusinessActivity = {
  orders: 0, open_orders: 0, reviews: 0, listings: 0, paid_plan: 0, customer_messages: 0,
  newsletter_signups: 0, waiting_list: 0, wishlist_saves: 0, partnerships: 0, integrations: 0,
};

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
const fieldClass = 'mt-1 w-full h-11 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

type FormFields = { reason: string; details: string; announcement_title: string; announcement_message: string; confirm_announcement: boolean };
const EMPTY_FORM: FormFields = { reason: '', details: '', announcement_title: '', announcement_message: '', confirm_announcement: false };

function errorFields(err: unknown): Record<string, string> {
  const fields = apiErrorBody(err)?.fields;
  return fields && typeof fields === 'object' ? fields as Record<string, string> : {};
}

export default function DeleteBusinessSection({ businessId, businessName }: Props) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { refreshHasBusiness } = useAuth();
  const id = useId();
  const [status, setStatus] = useState<DeletionStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [form, setForm] = useState<FormFields>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(i18n.language, { dateStyle: 'long' }) : '');

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const { data } = await client.get<DeletionStatus>(`/api/businesses/${businessId}/deletion`);
      // An unexpected body must not break the whole edit page: show "could not check" instead.
      if (!data || typeof data !== 'object' || typeof data.fresh !== 'boolean') throw new Error('Unexpected deletion status');
      setStatus({ ...data, activity: { ...EMPTY_ACTIVITY, ...(data.activity ?? {}) }, request: data.request ?? null });
    } catch {
      setLoadError(true);
    }
  }, [businessId]);

  useEffect(() => { void load(); }, [load]);

  const canDelete = !!businessName.trim() && sameName(typed, businessName);

  const remove = async () => {
    if (!canDelete || busy) return;
    setBusy(true);
    try {
      await client.delete(`/api/businesses/${businessId}`);
      toast.success(t('businessForm.deleted'));
      setConfirmOpen(false);
      void refreshHasBusiness(); // the menu may say Start a business again
      router.replace('/profile?view=business');
      router.refresh();
    } catch {
      toast.error(t('businessForm.deleteFailed'));
      void load(); // it may have become active meanwhile
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async () => {
    if (busy) return;
    setBusy(true);
    setFieldErrors({});
    try {
      await client.post(`/api/businesses/${businessId}/deletion-requests`, form);
      toast.success(t('businessForm.deletion.submitted'));
      setFormOpen(false);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setFieldErrors(errorFields(err));
      toast.error(t('businessForm.deletion.submitFailed'));
      void load();
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await client.post(`/api/businesses/${businessId}/deletion-requests/cancel`);
      toast.success(t('businessForm.deletion.withdrawn'));
      await load();
    } catch {
      toast.error(t('businessForm.deletion.withdrawFailed'));
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof FormFields>(key: K, value: FormFields[K]) => setForm((f) => ({ ...f, [key]: value }));
  const fieldError = (key: keyof FormFields) => (fieldErrors[key]
    ? <p id={`${id}-${key}-error`} className="mt-1 text-xs text-destructive">{t(`businessForm.deletion.errors.${key}`)}</p>
    : null);
  const describedBy = (key: keyof FormFields, hint?: boolean) =>
    [hint ? `${id}-${key}-hint` : '', fieldErrors[key] ? `${id}-${key}-error` : ''].filter(Boolean).join(' ') || undefined;

  const request = status?.request;
  const lastRejected = request?.status === 'rejected' ? request : null;

  let body: React.ReactNode;
  if (loadError) {
    body = (
      <div className="mt-2 text-xs text-muted-foreground">
        <p role="alert">{t('businessForm.deletion.loadFailed')}</p>
        <Button type="button" variant="outline" size="sm" className="mt-2 rounded-full" onClick={() => void load()}>
          {t('businessForm.deletion.retry')}
        </Button>
      </div>
    );
  } else if (!status) {
    body = <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">{t('businessForm.deletion.loading')}</p>;
  } else if (request?.status === 'approved') {
    body = (
      <div className="mt-2 text-xs">
        <p className="font-semibold">{t('businessForm.deletion.approvedTitle')}</p>
        <p className="mt-1 text-muted-foreground">{t('businessForm.deletion.approvedBody', { date: formatDate(request.closes_at) })}</p>
        {request.review_note && <p className="mt-1 text-muted-foreground">{t('businessForm.deletion.reviewNote', { note: request.review_note })}</p>}
      </div>
    );
  } else if (request?.status === 'pending') {
    body = (
      <div className="mt-2 text-xs">
        <p className="font-semibold">{t('businessForm.deletion.pendingTitle')}</p>
        <p className="mt-1 text-muted-foreground">{t('businessForm.deletion.pendingBody', { date: formatDate(request.created_at) })}</p>
        <Button type="button" variant="outline" className="mt-3 rounded-full" disabled={busy} onClick={() => void withdraw()}>
          {t('businessForm.deletion.withdraw')}
        </Button>
      </div>
    );
  } else if (status.fresh) {
    body = (
      <>
        <p className="mt-1 text-xs text-muted-foreground">{t('businessForm.deleteHint')}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 rounded-full border-destructive/50 text-destructive hover:bg-destructive/10"
          onClick={() => { setTyped(''); setConfirmOpen(true); }}
        >
          <Trash2 className="w-4 h-4 mr-1" aria-hidden="true" /> {t('businessForm.deleteButton')}
        </Button>
      </>
    );
  } else {
    const shown = ACTIVITY_ORDER.filter((key) => status.activity[key] > 0);
    body = (
      <>
        <p className="mt-1 text-xs text-muted-foreground">{t('businessForm.deletion.activeHint', { days: status.closing_days })}</p>
        {shown.length > 0 && (
          <div className="mt-2">
            <p className="text-xs font-medium">{t('businessForm.deletion.activityTitle')}</p>
            <ul className="mt-1 list-disc ps-5 text-xs text-muted-foreground">
              {shown.map((key) => <li key={key}>{t(`businessForm.deletion.activity.${key}`, { count: status.activity[key] })}</li>)}
            </ul>
          </div>
        )}
        {status.activity.open_orders > 0 && (
          <p className="mt-2 text-xs text-destructive">{t('businessForm.deletion.openOrdersWarning')}</p>
        )}
        <Button
          type="button"
          variant="outline"
          className="mt-3 rounded-full border-destructive/50 text-destructive hover:bg-destructive/10"
          onClick={() => { setFieldErrors({}); setFormOpen(true); }}
        >
          <Trash2 className="w-4 h-4 mr-1" aria-hidden="true" /> {t('businessForm.deletion.requestButton')}
        </Button>
      </>
    );
  }

  // What docs/legal/REFUND_POLICY.md 2.1 says. A new tab, so what is typed in the form is not lost. Part of the
  // description, so screen readers read it when the window opens.
  const refundNote = (
    <p className="mt-2">
      {t('businessForm.deleteRefund')}{' '}
      <a href="/service-agreement?tab=refunds" target="_blank" rel="noopener" className="font-medium text-primary underline">{t('accountDeletion.refundPolicy')}</a>
    </p>
  );

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl border border-destructive/40 p-4 mt-6">
      <h2 data-page-guide="biz-edit-delete" id={`${id}-title`} className="text-sm font-semibold text-destructive">{t('businessForm.deleteTitle')}</h2>
      {lastRejected && !status?.fresh && (
        <div className="mt-2 rounded-lg bg-muted/50 p-2 text-xs">
          <p className="font-semibold">{t('businessForm.deletion.rejectedTitle')}</p>
          {lastRejected.review_note && <p className="mt-1 text-muted-foreground">{t('businessForm.deletion.reviewNote', { note: lastRejected.review_note })}</p>}
        </div>
      )}
      {body}

      <AlertDialog open={confirmOpen} onOpenChange={(next: boolean) => { if (!busy) setConfirmOpen(next); }}>
        <AlertDialogContent>
          <form onSubmit={(e) => { e.preventDefault(); void remove(); }}>
            <AlertDialogHeader className="">
              <AlertDialogTitle>{t('businessForm.deleteConfirmTitle', { name: businessName })}</AlertDialogTitle>
              <AlertDialogDescription asChild><div><p>{t('businessForm.deleteConfirmDescription')}</p>{refundNote}</div></AlertDialogDescription>
            </AlertDialogHeader>
            <div className="my-4">
              <Label htmlFor={`${id}-confirm`}>{t('businessForm.deleteConfirmLabel')}</Label>
              <Input
                id={`${id}-confirm`}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={businessName}
                autoComplete="off"
                className="mt-1 h-11"
              />
            </div>
            <AlertDialogFooter className="">
              <AlertDialogCancel type="button" disabled={busy}>{t('businessForm.deleteCancel')}</AlertDialogCancel>
              <Button type="submit" disabled={!canDelete || busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {busy ? '…' : t('businessForm.deleteConfirm')}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={formOpen} onOpenChange={(next: boolean) => { if (!busy) setFormOpen(next); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={(e) => { e.preventDefault(); void submitRequest(); }} noValidate>
            <DialogHeader>
              <DialogTitle>{t('businessForm.deletion.formTitle', { name: businessName })}</DialogTitle>
              <DialogDescription asChild><div><p>{t('businessForm.deletion.formDescription')}</p>{refundNote}</div></DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4">
              <div>
                <Label htmlFor={`${id}-reason`}>{t('businessForm.deletion.reasonLabel')}</Label>
                <select
                  id={`${id}-reason`}
                  value={form.reason}
                  onChange={(e) => set('reason', e.target.value)}
                  aria-invalid={!!fieldErrors.reason}
                  aria-describedby={describedBy('reason')}
                  className={fieldClass}
                  required
                >
                  <option value="" disabled>—</option>
                  {REASONS.map((r) => <option key={r} value={r}>{t(`businessForm.deletion.reasons.${r}`)}</option>)}
                </select>
                {fieldError('reason')}
              </div>

              <div>
                <Label htmlFor={`${id}-details`}>{t('businessForm.deletion.detailsLabel')}</Label>
                <Textarea
                  id={`${id}-details`}
                  value={form.details}
                  onChange={(e) => set('details', e.target.value)}
                  maxLength={2000}
                  rows={3}
                  aria-invalid={!!fieldErrors.details}
                  aria-describedby={describedBy('details', true)}
                  className="mt-1"
                />
                <p id={`${id}-details-hint`} className="mt-1 text-xs text-muted-foreground">{t('businessForm.deletion.detailsHint')}</p>
                {fieldError('details')}
              </div>

              <fieldset className="rounded-lg border border-border p-3">
                <legend className="px-1 text-sm font-semibold">{t('businessForm.deletion.announcementHeading')}</legend>
                <p className="text-xs text-muted-foreground">{t('businessForm.deletion.announcementHint')}</p>
                <div className="mt-3">
                  <Label htmlFor={`${id}-title-input`}>{t('businessForm.deletion.announcementTitleLabel')}</Label>
                  <Input
                    id={`${id}-title-input`}
                    value={form.announcement_title}
                    onChange={(e) => set('announcement_title', e.target.value)}
                    maxLength={120}
                    aria-invalid={!!fieldErrors.announcement_title}
                    aria-describedby={describedBy('announcement_title')}
                    className="mt-1 h-11"
                  />
                  {fieldError('announcement_title')}
                </div>
                <div className="mt-3">
                  <Label htmlFor={`${id}-message`}>{t('businessForm.deletion.announcementMessageLabel')}</Label>
                  <Textarea
                    id={`${id}-message`}
                    value={form.announcement_message}
                    onChange={(e) => set('announcement_message', e.target.value)}
                    maxLength={2000}
                    rows={4}
                    aria-invalid={!!fieldErrors.announcement_message}
                    aria-describedby={describedBy('announcement_message', true)}
                    className="mt-1"
                  />
                  <p id={`${id}-announcement_message-hint`} className="mt-1 text-xs text-muted-foreground">{t('businessForm.deletion.announcementMessageHint')}</p>
                  {fieldError('announcement_message')}
                </div>
                <div className="mt-3 flex items-start gap-2">
                  <input
                    id={`${id}-agree`}
                    type="checkbox"
                    checked={form.confirm_announcement}
                    onChange={(e) => set('confirm_announcement', e.target.checked)}
                    aria-describedby={describedBy('confirm_announcement')}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <Label htmlFor={`${id}-agree`} className="text-xs font-normal leading-snug">{t('businessForm.deletion.confirmLabel')}</Label>
                </div>
                {fieldError('confirm_announcement')}
              </fieldset>
            </div>

            <DialogFooter className="mt-4 gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setFormOpen(false)}>
                {t('businessForm.deleteCancel')}
              </Button>
              <Button
                type="submit"
                disabled={busy || !form.reason || !form.confirm_announcement}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {busy ? '…' : t('businessForm.deletion.submit')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
