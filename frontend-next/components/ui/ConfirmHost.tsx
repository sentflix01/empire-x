'use client';
/**
 * ConfirmHost — draws the dialogs that lib/confirmAction.ts asks for (audit
 * NB-331): a yes/no confirmation, a labelled and validated text field in
 * place of window.prompt, and an acknowledgement in place of window.alert.
 *
 * Mounted once in app/providers.tsx. One request is shown at a time; a new
 * request while one is open cancels the open one. Closing with Esc or the
 * overlay counts as cancel. Focus moves into the dialog and back to the
 * control that opened it (Radix).
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { registerConfirmHost, type ConfirmRequest } from '@/lib/confirmAction';

function cancel(request: ConfirmRequest): void {
  if (request.kind === 'confirm') request.resolve(false);
  else if (request.kind === 'prompt') request.resolve(null);
  else request.resolve();
}

export default function ConfirmHost() {
  const { t } = useTranslation();
  const inputId = useId();
  const errorId = useId();
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const current = useRef<ConfirmRequest | null>(null);

  useEffect(() => {
    registerConfirmHost((next) => {
      if (current.current) cancel(current.current);
      current.current = next;
      setValue(next.kind === 'prompt' ? next.options.initialValue ?? '' : '');
      setError(null);
      setRequest(next);
    });
    return () => {
      registerConfirmHost(null);
      if (current.current) cancel(current.current);
      current.current = null;
    };
  }, []);

  const close = useCallback((answer: 'cancel' | 'ok') => {
    const r = current.current;
    current.current = null;
    setRequest(null);
    if (!r) return;
    if (answer === 'cancel') { cancel(r); return; }
    if (r.kind === 'confirm') r.resolve(true);
    else if (r.kind === 'notice') r.resolve();
  }, []);

  const submitPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const r = current.current;
    if (!r || r.kind !== 'prompt') return;
    const answer = value.trim();
    if (r.options.required && !answer) { setError(t('confirmDialog.fieldRequired')); return; }
    if (r.options.maxLength && answer.length > r.options.maxLength) {
      setError(t('confirmDialog.tooLong', { max: r.options.maxLength }));
      return;
    }
    current.current = null;
    setRequest(null);
    r.resolve(answer);
  };

  if (request?.kind === 'prompt') {
    const o = request.options;
    const Field = o.multiline ? 'textarea' : 'input';
    return (
      <Dialog open onOpenChange={(open) => { if (!open) close('cancel'); }}>
        <DialogContent className="max-w-md">
          <form onSubmit={submitPrompt} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle>{o.title}</DialogTitle>
              {o.description && <DialogDescription>{o.description}</DialogDescription>}
            </DialogHeader>
            <div className="space-y-1.5">
              <label htmlFor={inputId} className="block text-sm font-medium">{o.label}</label>
              <Field
                id={inputId}
                value={value}
                onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setValue(e.target.value); setError(null); }}
                placeholder={o.placeholder}
                maxLength={o.maxLength ? o.maxLength + 1 : undefined}
                aria-required={o.required ? true : undefined}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                rows={o.multiline ? 3 : undefined}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the dialog the user opened (audit NB-070)
                autoFocus
              />
              {error && <p id={errorId} className="text-sm text-destructive" role="alert">{error}</p>}
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="rounded-full" onClick={() => close('cancel')}>
                {o.cancelLabel ?? t('confirmDialog.cancel')}
              </Button>
              <Button type="submit" variant={o.destructive ? 'destructive' : 'default'} className="rounded-full">
                {o.confirmLabel ?? t('confirmDialog.confirm')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  const o = request?.options;
  const isNotice = request?.kind === 'notice';
  const destructive = request?.kind === 'confirm' && request.options.destructive;
  return (
    <AlertDialog open={!!request} onOpenChange={(open: boolean) => { if (!open) close('cancel'); }}>
      <AlertDialogContent>
        <AlertDialogHeader className="">
          <AlertDialogTitle>{o?.title}</AlertDialogTitle>
          {o?.description
            ? <AlertDialogDescription>{o.description}</AlertDialogDescription>
            : <AlertDialogDescription className="sr-only">{o?.title}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter className="">
          {!isNotice && (
            <AlertDialogCancel onClick={() => close('cancel')}>
              {(request?.kind === 'confirm' && request.options.cancelLabel) || t('confirmDialog.cancel')}
            </AlertDialogCancel>
          )}
          <AlertDialogAction
            onClick={(e: React.MouseEvent) => { e.preventDefault(); close('ok'); }}
            className={destructive ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
          >
            {isNotice
              ? (request?.kind === 'notice' && request.options.closeLabel) || t('confirmDialog.ok')
              : (request?.kind === 'confirm' && request.options.confirmLabel) || t('confirmDialog.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
