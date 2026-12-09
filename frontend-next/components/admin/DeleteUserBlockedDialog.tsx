'use client';
/**
 * DeleteUserBlockedDialog — shown when the admin "delete user" call answers 409
 * OPEN_ORDERS or WALLET_BALANCE.
 *
 * DECISIONS 2026-12-09 App batch, decision 7: the server decides whether an
 * override is allowed (`overridable`: every open order unpaid and the wallet
 * empty). Only then does the dialog offer the override checkbox and a required
 * reason; the server checks the reason length again and cancels the unpaid
 * orders itself.
 */
import React, { useId, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export const OVERRIDE_REASON_MIN = 20;

export interface BlockedOrder {
  id: string;
  status: string;
  role: 'buyer' | 'seller';
  unpaid: boolean;
}

export interface DeleteUserBlock {
  userId: string;
  email?: string;
  code: string;
  message: string;
  overridable: boolean;
  orders: BlockedOrder[];
}

const STATUS_LABEL: Record<string, string> = {
  requested: 'request, no price yet',
  awaiting_payment: 'awaiting payment',
  expired: 'expired, unpaid',
  payment_reported: 'payment reported',
  pending: 'checkout in progress',
};

interface Props {
  block: DeleteUserBlock | null;
  busy?: boolean;
  onClose: () => void;
  onOverride: (reason: string) => void;
}

export default function DeleteUserBlockedDialog({ block, busy = false, onClose, onOverride }: Props) {
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState('');
  const checkboxId = useId();
  const reasonId = useId();
  const hintId = useId();
  const reasonOk = reason.trim().length >= OVERRIDE_REASON_MIN;

  const close = () => { setChecked(false); setReason(''); onClose(); };

  return (
    <Dialog open={!!block} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>This account cannot be deleted yet</DialogTitle>
          <DialogDescription>{block?.message}</DialogDescription>
        </DialogHeader>
        {block && block.orders.length > 0 && (
          <ul className="max-h-40 space-y-1 overflow-y-auto text-sm" aria-label="Open orders">
            {block.orders.map((o) => (
              <li key={o.id} className="flex justify-between gap-2">
                <span className="font-mono text-xs">{o.id.slice(0, 8)}</span>
                <span className="text-muted-foreground">
                  as {o.role} · {STATUS_LABEL[o.status] ?? o.status}{o.unpaid ? '' : ' · blocks deletion'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {block && !block.overridable && (
          <p className="text-sm text-muted-foreground" role="status">
            {block.code === 'WALLET_BALANCE'
              ? 'The wallet still holds money, so this cannot be overridden.'
              : 'Some orders are paid or have a payment in progress, so this cannot be overridden. Ban the account instead and delete it once those orders are finished.'}
          </p>
        )}
        {block?.overridable && (
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <input
                id={checkboxId}
                type="checkbox"
                className="mt-1"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              <label htmlFor={checkboxId} className="text-sm">
                Override: cancel the unpaid orders above (their stock is released and the other party is told), then delete the account.
              </label>
            </div>
            {checked && (
              <div className="space-y-1">
                <label htmlFor={reasonId} className="text-sm font-medium">Reason (kept in the audit log)</label>
                <textarea
                  id={reasonId}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  aria-describedby={hintId}
                  required
                  rows={3}
                  maxLength={1000}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
                <p id={hintId} className="text-xs text-muted-foreground">At least {OVERRIDE_REASON_MIN} characters.</p>
              </div>
            )}
          </div>
        )}
        <div className="flex gap-2 pt-1">
          {block?.overridable && (
            <Button
              onClick={() => onOverride(reason.trim())}
              disabled={!checked || !reasonOk || busy}
              className="flex-1 bg-destructive hover:bg-destructive/90 text-white rounded-full"
            >
              Cancel orders and delete
            </Button>
          )}
          <Button variant="outline" onClick={close} className="flex-1 rounded-full">Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
