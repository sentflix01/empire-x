'use client';
/**
 * Website history (Step 14; flag website_history): the last versions of a
 * published website that an Update replaced, with a preview, Restore and Delete.
 *
 * Restore only hands the version to Studio, as unsaved changes. Nothing here
 * changes the live website; the owner's Update does, with its usual checks.
 * On a phone the list and the preview take turns; elsewhere they sit side by side.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/orders';
import '@/lib/english/studio';
import { ArrowLeft, History, ImageOff, Info, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { tx } from '@/lib/tx';
import { planShort, siteFontFamilyName, type SiteCopy } from '@/lib/websiteHistory';
import BuilderPreview from '@/components/showroom/BuilderPreview';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { PreviewMode } from '@/components/showroom/studio/StudioMenus';

interface VersionRow { id: string; title: string; replaced_at: string }

interface Props {
  showroomId: string;
  phone: boolean;
  previewMode: PreviewMode;
  businessId: string | null;
  /** Section types this website keeps at their earlier level. */
  keptSections?: readonly string[];
  /** Demo websites need no plan. */
  demo: boolean;
  /** "Update" or "Publish": the button that puts a restored version live. */
  publishWord: string;
  /** Reads a stored version the way Studio reads the live website. */
  toCopy: (version: Record<string, unknown>) => SiteCopy;
  onRestore: (copy: SiteCopy) => void;
  onClose: () => void;
  /** Where the focus goes when the dialog closes. */
  returnFocus: () => void;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function WebsiteHistoryDialog({ showroomId, phone, previewMode, businessId, keptSections, demo, publishWord, toCopy, onRestore, onClose, returnFocus }: Props) {
  const { t } = useTranslation();
  const base = `/api/showrooms/${showroomId}/versions`;
  const [versions, setVersions] = useState<VersionRow[] | null>(null);
  const [listFailed, setListFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copy, setCopy] = useState<{ id: string; site: SiteCopy } | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [toDelete, setToDelete] = useState<VersionRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteOpener = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const toCopyRef = useRef(toCopy);
  toCopyRef.current = toCopy;

  // The business's plan now, so a version above it says so before the owner restores it.
  // Not known (still loading, or the check failed): nothing is said, and Update checks as always.
  const [plan, setPlan] = useState<{ tier?: string | null; current_period_end?: string | null } | null>(null);
  useEffect(() => {
    if (!businessId || demo) return;
    let live = true;
    apiFetch(`/api/subscriptions/my?business_id=${encodeURIComponent(businessId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((p) => { if (live && p) setPlan(p); })
      .catch(() => { /* Update checks the plan */ });
    return () => { live = false; };
  }, [businessId, demo]);

  // Photos of the open version that no longer load. The page leaves them out, as it does for visitors.
  const [missing, setMissing] = useState<{ id: string; srcs: string[] }>({ id: '', srcs: [] });
  const onPhotoError = (e: React.SyntheticEvent) => {
    if (!openId || !(e.target instanceof HTMLImageElement)) return;
    const src = e.target.currentSrc || e.target.src;
    setMissing((m) => (m.id !== openId ? { id: openId, srcs: [src] } : m.srcs.includes(src) ? m : { id: openId, srcs: [...m.srcs, src] }));
  };

  const loadList = useCallback(async () => {
    setListFailed(false);
    setVersions(null);
    try {
      const res = await apiFetch(base);
      if (!res.ok) throw new Error();
      const rows = ((await res.json()) as { versions: VersionRow[] }).versions;
      setVersions(rows);
      // Beside the list there is room for a preview: show the newest at once.
      setOpenId(phone ? null : rows[0]?.id ?? null);
    } catch { setListFailed(true); }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- turning a tablet must not load the list again
  }, [base]);
  useEffect(() => { void loadList(); }, [loadList]);

  useEffect(() => {
    if (!openId) return;
    let live = true;
    setOpenFailed(false);
    apiFetch(`${base}/${openId}`)
      .then(async (res) => {
        if (res.status === 404) {
          // A newer Update (another tab or device) pushed it out while this list was open.
          if (live) { toast.info(tx('studio.history.gone', 'This version is no longer kept.')); void loadList(); }
          return;
        }
        if (!res.ok) throw new Error();
        const site = toCopyRef.current(await res.json() as Record<string, unknown>);
        if (live) setCopy({ id: openId, site });
      })
      .catch(() => { if (live) setOpenFailed(true); });
    return () => { live = false; };
  }, [base, openId, attempt, loadList]);

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`${base}/${toDelete.id}`, { method: 'DELETE' });
      // 404: already gone, which is what the owner asked for.
      if (!res.ok && res.status !== 404) throw new Error();
      const left = (versions ?? []).filter((v) => v.id !== toDelete.id);
      setVersions(left);
      if (openId === toDelete.id) setOpenId(phone ? null : left[0]?.id ?? null);
      toast.success(tx('studio.history.deleted', 'Version deleted.'));
    } catch {
      toast.error(tx('studio.history.deleteFailed', 'Could not delete this version. Try again.'));
    } finally { setDeleting(false); }
  };

  /** Back to the bin button that asked, or to the heading when its row was deleted. */
  const closeConfirm = () => {
    setToDelete(null);
    window.setTimeout(() => {
      const opener = deleteOpener.current;
      (opener?.isConnected ? opener : headingRef.current)?.focus();
    }, 0);
  };

  /** Esc pressed just as the delete question opens can reach this dialog instead: it answers the question, never closes the history. */
  const dismiss = () => {
    if (!toDelete) onClose();
    else if (!deleting) closeConfirm();
  };

  const opened = versions?.find((v) => v.id === openId) ?? null;
  const site = opened && copy?.id === opened.id ? copy.site : null;
  const needsPlan = site && plan ? planShort(site.activeSections, plan, undefined, keptSections) : null;
  const photosGone = site && missing.id === openId ? missing.srcs.length : 0;
  const showList = !phone || !opened;
  const back = () => { setOpenId(null); window.setTimeout(() => headingRef.current?.focus(), 0); };

  const list = (
    <div className={phone ? 'min-h-0 flex-1 overflow-y-auto p-3' : 'w-80 shrink-0 overflow-y-auto border-r border-border p-3'}>
      {listFailed ? (
        <div role="alert" className="space-y-3 p-2 text-sm">
          <p>{t('studio.history.loadFailed')}</p>
          <Button size="sm" variant="outline" onClick={() => { void loadList(); }}>{t('orders.tryAgain')}</Button>
        </div>
      ) : !versions ? (
        <p role="status" className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('studio.history.loading')}
        </p>
      ) : versions.length === 0 ? (
        <p className="p-2 text-sm text-muted-foreground">{t('studio.history.empty')}</p>
      ) : (
        <ul className="space-y-1.5" aria-label={t('studio.history.title')}>
          {versions.map((v) => {
            const date = when(v.replaced_at);
            const on = v.id === openId;
            return (
              <li key={v.id} className={`flex items-center gap-1 rounded-xl border ${on ? 'border-primary bg-primary/5' : 'border-border'}`}>
                <button type="button" aria-current={on ? 'true' : undefined} onClick={() => setOpenId(v.id)}
                  className="min-h-14 min-w-0 flex-1 rounded-xl px-3 py-2 text-left hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className="block text-sm font-semibold">{t('studio.history.liveUntil', { date })}</span>
                  <span className="block truncate text-xs text-muted-foreground">{v.title}</span>
                </button>
                <button type="button" onClick={(e) => { deleteOpener.current = e.currentTarget; setToDelete(v); }} aria-label={t('studio.history.deleteOne', { date })}
                  className="mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive-subtle hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const preview = opened && (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* The preview scrolls, so it takes keyboard focus (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div role="region" tabIndex={0} aria-busy={!site && !openFailed} aria-label={t('studio.history.previewOf', { date: when(opened.replaced_at) })}
        onErrorCapture={onPhotoError}
        className="min-h-0 flex-1 overflow-auto bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
        {site ? (
          <BuilderPreview formData={site.formData} activeSections={site.activeSections} mode={phone ? 'mobile' : previewMode} compact={phone}
            showWhatsapp={site.formData.whatsappButton !== false} fontFamily={siteFontFamilyName(site.formData)} businessId={businessId} />
        ) : openFailed ? (
          <div role="alert" className="space-y-3 p-4 text-sm">
            <p>{t('studio.history.openFailed')}</p>
            <Button size="sm" variant="outline" onClick={() => setAttempt((n) => n + 1)}>{t('orders.tryAgain')}</Button>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('studio.history.opening')}
          </p>
        )}
      </div>
      {/* Always here, so a screen reader hears a note that arrives later. */}
      <div role="status" className={needsPlan || photosGone ? 'shrink-0 space-y-1.5 border-t border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-foreground' : 'sr-only'}>
        {needsPlan && <p className="flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('studio.history.needsPlan', { plan: needsPlan })}</p>}
        {photosGone > 0 && <p className="flex gap-2"><ImageOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('studio.history.photosGone', { count: photosGone })}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-border p-3">
        <p id="website-history-note" className="min-w-48 flex-1 text-sm text-muted-foreground">{t('studio.history.restoreNote', { button: publishWord })}</p>
        <Button disabled={!site} aria-describedby="website-history-note" onClick={() => { if (site) onRestore(site); }} className="min-h-11 rounded-full max-sm:w-full">
          <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />{t('studio.history.restore')}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <Dialog open onOpenChange={(next: boolean) => { if (!next) dismiss(); }}>
        <DialogContent data-testid="website-history"
          onCloseAutoFocus={(e: Event) => { e.preventDefault(); returnFocus(); }}
          className={`flex flex-col gap-0 overflow-hidden p-0 ${phone ? 'h-dvh max-w-none' : 'h-[88dvh] w-[calc(100vw-2rem)] max-w-6xl'}`}>
          <div className="flex shrink-0 items-start gap-2 border-b border-border p-4 pr-12">
            {phone && opened && (
              // eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the preview the user opened (audit NB-070)
              <button type="button" autoFocus onClick={back} aria-label={t('studio.history.back')}
                className="-ml-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0 space-y-1">
              <DialogTitle ref={headingRef} tabIndex={-1} className="flex items-center gap-2 leading-snug text-foreground outline-none">
                {showList && <History className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
                {phone && opened ? t('studio.history.liveUntil', { date: when(opened.replaced_at) }) : t('studio.history.title')}
              </DialogTitle>
              <DialogDescription className={phone && opened ? 'sr-only' : ''}>{t('studio.history.intro')}</DialogDescription>
            </div>
          </div>
          <div className="flex min-h-0 flex-1">
            {showList && list}
            {preview}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(next) => { if (!next) closeConfirm(); }}
        title={t('studio.history.deleteTitle')}
        description={t('studio.history.deleteText', { date: toDelete ? when(toDelete.replaced_at) : '' })}
        confirmLabel={t('studio.history.delete')}
        cancelLabel={t('studio.more.keep')}
        busy={deleting}
        onConfirm={remove}
      />
    </>
  );
}
