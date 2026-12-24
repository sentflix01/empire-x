'use client';
/**
 * Change or remove a photo on the page in Studio's Live preview (DECISIONS
 * 2026-12-18, Step 2 part 2, flag studio_inline_photos). Each photo of the
 * chosen or pointed-at section gets two buttons in its top-left corner:
 * Change photo (pick a file; same checks and upload as the form's photo
 * field) and Remove (asks first, as Delete does). The photo is saved through
 * the same field as the form, so the form, the preview and Undo follow.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { uploadFile } from '@/lib/uploadFile';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { photoFileProblem, type PhotoSlot } from '@/lib/inlinePhotos';

export interface PlacedPhoto {
  slot: PhotoSlot;
  /** What the buttons say this photo is ("Background photo", "Items 2"). */
  name: string;
  left: number;
  top: number;
  /** The photo's width: on a narrow one (a card on a small screen) Change photo shows its icon only. */
  width?: number;
}

/** Narrower than this, the two buttons (about 180 px) would spill over the next card. */
export const COMPACT_PHOTO_WIDTH = 220;

interface Props {
  photos: PlacedPhoto[];
  /** Save a photo (the new address, or '' to remove it). */
  onSave: (slot: PhotoSlot, url: string) => void;
  /**
   * A button was used: Studio chooses the section, so the buttons stay while
   * the file picker or the remove question is open (the pointer leaves the page).
   */
  onStart: () => void;
}

const chip = 'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-card/95 px-3 font-sans text-xs font-semibold text-foreground shadow-lg ring-1 ring-border hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60';

export default function InlinePhotoControls({ photos, onSave, onStart }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<PlacedPhoto | null>(null);
  const [busy, setBusy] = useState<PlacedPhoto | null>(null);
  const [removing, setRemoving] = useState<PlacedPhoto | null>(null);
  const [error, setError] = useState('');
  // The message goes after a while, or at the next try.
  useEffect(() => {
    if (!error) return;
    const id = window.setTimeout(() => setError(''), 6000);
    return () => window.clearTimeout(id);
  }, [error]);
  const keyOf = (p: PlacedPhoto) => `${p.slot.field}:${p.slot.index ?? ''}:${p.slot.sub ?? ''}`;

  const pick = async (file?: File) => {
    const p = target;
    if (input.current) input.current.value = '';
    if (!file || !p) return;
    setError('');
    const problem = photoFileProblem(file);
    if (problem) { setError(t(problem)); return; }
    setBusy(p);
    try {
      onSave(p.slot, await uploadFile(file));
    } catch (err) {
      setError(apiErrorMessage(err, t('studio.photo.uploadFailed')));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true"
        data-testid="inline-photo-input" onChange={(e) => { void pick(e.target.files?.[0]); }} />
      {photos.map((p) => {
        const loading = busy && keyOf(busy) === keyOf(p);
        const compact = p.width !== undefined && p.width < COMPACT_PHOTO_WIDTH;
        return (
          <div key={keyOf(p)} data-inline-photo={keyOf(p)} className="absolute z-20 flex items-center gap-1" style={{ left: p.left + 8, top: p.top + 8 }}>
            <button type="button" className={compact ? `${chip} w-9 justify-center px-0` : chip} disabled={Boolean(busy)}
              aria-label={t('studio.photo.changeFor', { label: p.name })} title={compact ? t('studio.photo.changeFor', { label: p.name }) : undefined}
              onClick={(e) => { e.stopPropagation(); onStart(); setTarget(p); input.current?.click(); }}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
              {!compact && (loading ? t('studio.photo.uploading') : t('studio.photo.change'))}
            </button>
            <button type="button" className={`${chip} w-9 justify-center px-0 hover:text-destructive`} disabled={Boolean(busy)}
              aria-label={t('studio.inlinePhoto.remove', { label: p.name })}
              onClick={(e) => { e.stopPropagation(); onStart(); setRemoving(p); }}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
      <p role="status" className="sr-only">{busy ? t('studio.photo.uploadingFor', { label: busy.name }) : ''}</p>
      {error && (
        <p role="alert" className="absolute left-2 top-2 z-30 max-w-[90%] rounded-lg bg-destructive px-3 py-1.5 font-sans text-xs font-medium text-destructive-foreground shadow-lg">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title={t('studio.inlinePhoto.confirmTitle', { label: removing?.name ?? '' })}
        description={t('studio.inlinePhoto.confirmBody')}
        confirmLabel={t('studio.inlinePhoto.confirmAction')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => { if (removing) onSave(removing.slot, ''); }}
      />
    </>
  );
}
