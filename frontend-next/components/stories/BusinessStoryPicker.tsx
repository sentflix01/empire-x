'use client';
import React from 'react';
import NextImage from 'next/image';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** One of the signed-in owner's businesses, as `loadOwnerBusinesses` returns it. */
export interface OwnedBusiness {
  id: string;
  business_name?: string | null;
  business_logo_url?: string | null;
  business_theme_color?: string | null;
}

/**
 * "Post a story for…" (owner, 25 Dec 2026; DECISIONS 2026-12-25, "Stories on profile pictures"):
 * an owner of several businesses picks which one a story is for before the file picker opens.
 * A Radix dialog (focus kept inside, Escape and the backdrop close it); each business is one
 * full-width button, at least 56 px tall, with its logo or initial and its name.
 */
export default function BusinessStoryPicker({ open, businesses, onPick, onClose, returnFocusTo }: {
  open: boolean;
  businesses: OwnedBusiness[];
  onPick: (businessId: string) => void;
  onClose: () => void;
  /** The "+" that opened it: focus goes back there on close (the dialog has no Radix trigger). */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={(next: boolean) => { if (!next) onClose(); }}>
      <DialogContent
        className="max-w-sm rounded-2xl p-5"
        data-testid="business-story-picker"
        onCloseAutoFocus={(e: Event) => { if (returnFocusTo?.current) { e.preventDefault(); returnFocusTo.current.focus(); } }}
      >
        <DialogHeader>
          <DialogTitle>{String(t('stories.pickTitle'))}</DialogTitle>
          <DialogDescription>{String(t('stories.pickDescription'))}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {businesses.map((b) => {
            const name = b.business_name || String(t('nav.business'));
            return (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onPick(b.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                    {b.business_logo_url
                      ? <NextImage src={b.business_logo_url} alt="" width={40} height={40} className="h-full w-full object-cover" unoptimized />
                      : name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
