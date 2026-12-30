'use client';
/**
 * Admin → Banner slides (owner, 27 Dec 2026; DECISIONS 2026-12-27).
 *
 * Adds, orders and switches the feed banner's slides (backend/routes/bannerSlides.ts):
 * - Uploaded video: a short MP4 (the upload limit, 10 MB) that plays silently in the banner, plus a
 *   thumbnail picture (shown while it loads and with reduced motion).
 * - YouTube link: plays muted while its slide is shown; the picture is optional (YouTube's own is used).
 * Order: drag a row (mouse) or use its up and down buttons (keyboard, touch; WCAG 2.5.7).
 * At most `maxActive` slides are on at once; any number can be saved.
 * Built-in slides (the banner clip and the landing page's eight videos) can be reordered and
 * switched off, not removed.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Film, GripVertical, Loader2, Plus, Trash2, Upload, MonitorPlay } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { uploadFile } from '@/lib/uploadFile';
import { youtubeId, youtubeThumbnail } from '@/lib/youtube';
import {
  createBannerSlide, deleteBannerSlide, fetchAdminBannerSlides, reorderBannerSlides, updateBannerSlide,
  type AdminBannerSlide,
} from '@/lib/api/bannerSlides';

const TITLE_MAX = 80;
const VIDEO_MAX_MB = 10;
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

type Draft = { kind: 'file' | 'youtube'; title_en: string; title_am: string; youtube_url: string; thumbnail_url: string; clip_url: string; clipSize: number };
const EMPTY: Draft = { kind: 'youtube', title_en: '', title_am: '', youtube_url: '', thumbnail_url: '', clip_url: '', clipSize: 0 };

function UploadButton({ label, accept, busy, onFile, testId }: { label: string; accept: string; busy: boolean; onFile: (f: File) => void; testId: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" data-testid={testId}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()} className="gap-1.5">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
        {label}
      </Button>
    </>
  );
}

function SlideForm({ onCreated }: { onCreated: () => void }) {
  const [d, setD] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState<'' | 'thumb' | 'clip' | 'save'>('');
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const ytId = youtubeId(d.youtube_url);
  const preview = d.thumbnail_url || (d.kind === 'youtube' ? youtubeThumbnail(d.youtube_url) : null);

  const upload = async (file: File, what: 'thumb' | 'clip') => {
    if (what === 'clip') {
      if (file.type !== 'video/mp4') { toast.error('Upload an MP4 video.'); return; }
      if (file.size > VIDEO_MAX_MB * 1024 * 1024) { toast.error(`This video is ${mb(file.size)}. The limit is ${VIDEO_MAX_MB} MB: put longer videos on YouTube.`); return; }
    } else if (!file.type.startsWith('image/')) { toast.error('Upload a picture (JPG, PNG or WebP).'); return; }
    setBusy(what);
    try {
      const url = await uploadFile(file);
      set(what === 'clip' ? { clip_url: url, clipSize: file.size } : { thumbnail_url: url });
    } catch (e) {
      toast.error(apiErrorMessage(e, 'The upload failed.'));
    } finally { setBusy(''); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    try {
      const { activeLimitReached } = await createBannerSlide({
        kind: d.kind, title_en: d.title_en, title_am: d.title_am,
        thumbnail_url: d.thumbnail_url || null,
        ...(d.kind === 'file' ? { clip_url: d.clip_url || null } : { youtube_url: d.youtube_url || null }),
      });
      toast.success(activeLimitReached ? 'Saved, switched off: 20 slides are already on.' : 'Slide added to the banner.');
      setD({ ...EMPTY, kind: d.kind });
      onCreated();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the slide.'));
    } finally { setBusy(''); }
  };

  const ready = d.title_en.trim() && (d.kind === 'youtube' ? !!ytId : !!d.clip_url && !!d.thumbnail_url);

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-4" aria-labelledby="banner-add-title" data-testid="banner-slide-form">
      <h3 id="banner-add-title" className="text-sm font-bold">Add a slide</h3>
      <fieldset className="flex gap-2">
        <legend className="sr-only">Video source</legend>
        {([['youtube', 'YouTube link', MonitorPlay], ['file', 'Upload a video', Film]] as const).map(([kind, label, Icon]) => (
          <label key={kind} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${d.kind === kind ? 'border-primary bg-primary-subtle text-primary' : 'border-border text-muted-foreground hover:bg-secondary'}`}>
            <input type="radio" name="banner-kind" value={kind} checked={d.kind === kind} onChange={() => set({ kind })} className="sr-only" />
            <Icon className="h-4 w-4" aria-hidden="true" />{label}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 text-sm font-medium">
          <label htmlFor="banner-title-en" className="block">English title</label>
          <Input id="banner-title-en" aria-describedby="banner-title-en-hint" value={d.title_en} maxLength={TITLE_MAX} required onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ title_en: e.target.value })} placeholder="Build your mini website" />
          <span id="banner-title-en-hint" className="block text-xs text-muted-foreground">{d.title_en.length}/{TITLE_MAX} · 3–4 words fit best beside “Get started”</span>
        </div>
        <div className="space-y-1 text-sm font-medium">
          <label htmlFor="banner-title-am" className="block">Amharic title</label>
          <Input id="banner-title-am" aria-describedby="banner-title-am-hint" value={d.title_am} maxLength={TITLE_MAX} lang="am" onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ title_am: e.target.value })} placeholder="ሚኒ ድረ-ገጽዎን ይገንቡ" />
          <span id="banner-title-am-hint" className="block text-xs text-muted-foreground">{d.title_am.length}/{TITLE_MAX} · the English title shows when empty</span>
        </div>
      </div>

      {d.kind === 'youtube' ? (
        <div className="space-y-1 text-sm font-medium">
          <label htmlFor="banner-youtube" className="block">Link to the YouTube video</label>
          <Input id="banner-youtube" aria-describedby="banner-youtube-hint" value={d.youtube_url} inputMode="url" onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ youtube_url: e.target.value })} placeholder="https://www.youtube.com/watch?v=… or https://youtu.be/…" aria-invalid={!!d.youtube_url && !ytId} />
          <span id="banner-youtube-hint" className={`block text-xs ${d.youtube_url && !ytId ? 'text-destructive' : 'text-muted-foreground'}`}>
            {d.youtube_url && !ytId ? 'This is not a YouTube video link.' : 'It plays without sound while its slide is shown. With a YouTube link on, the banner is taller and the title sits below the video. The video must allow embedding on YouTube.'}
          </span>
        </div>
      ) : (
        <div className="space-y-1 text-sm">
          <p className="font-medium">Video (MP4, up to {VIDEO_MAX_MB} MB)</p>
          <div className="flex flex-wrap items-center gap-2">
            <UploadButton label={d.clip_url ? 'Replace video' : 'Upload video'} accept="video/mp4" busy={busy === 'clip'} onFile={(f) => upload(f, 'clip')} testId="banner-clip-input" />
            {d.clip_url && <span className="text-xs text-success">Uploaded · {mb(d.clipSize)}</span>}
          </div>
          <p className="text-xs text-muted-foreground">It plays silently in the banner on every feed visit and uses the free storage plan’s monthly bandwidth: keep it short (15 s or less). Put longer videos on YouTube.</p>
        </div>
      )}

      <div className="space-y-2 text-sm">
        <p className="font-medium">Thumbnail picture {d.kind === 'youtube' ? '(optional: YouTube’s picture is used)' : '(required)'}</p>
        <div className="flex flex-wrap items-center gap-3">
          <UploadButton label={d.thumbnail_url ? 'Replace picture' : 'Upload picture'} accept="image/jpeg,image/png,image/webp" busy={busy === 'thumb'} onFile={(f) => upload(f, 'thumb')} testId="banner-thumb-input" />
          <span className="text-xs text-muted-foreground">Wide, 1280 × 480 (8:3)</span>
        </div>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Thumbnail preview" className="aspect-[8/3] w-full max-w-sm rounded-xl border border-border object-cover" />
        )}
      </div>

      <Button type="submit" disabled={!ready || busy !== ''} className="gap-1.5">
        {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
        Add to the banner
      </Button>
    </form>
  );
}

export default function BannerSlidesPanel() {
  const [slides, setSlides] = useState<AdminBannerSlide[]>([]);
  const [maxActive, setMaxActive] = useState(20);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<AdminBannerSlide | null>(null);
  const [busyRemove, setBusyRemove] = useState(false);
  const [announce, setAnnounce] = useState('');
  const dragId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchAdminBannerSlides();
      setSlides(data.slides); setMaxActive(data.maxActive);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not load the banner slides.'));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saveOrder = async (next: AdminBannerSlide[], moved?: AdminBannerSlide) => {
    const before = slides;
    setSlides(next);
    try {
      await reorderBannerSlides(next.map((s) => s.id));
      if (moved) setAnnounce(`${moved.title_en}: position ${next.indexOf(moved) + 1} of ${next.length}`);
    } catch (e) {
      setSlides(before);
      toast.error(apiErrorMessage(e, 'Could not save the order.'));
    }
  };
  const move = (i: number, step: -1 | 1) => {
    const j = i + step;
    if (j < 0 || j >= slides.length) return;
    const next = [...slides];
    [next[i], next[j]] = [next[j], next[i]];
    void saveOrder(next, slides[i]);
  };
  const toggle = async (s: AdminBannerSlide, active: boolean) => {
    try {
      const updated = await updateBannerSlide(s.id, { active });
      setSlides((list) => list.map((x) => (x.id === s.id ? updated : x)));
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not change the slide.'));
    }
  };
  const remove = async () => {
    if (!removing) return;
    setBusyRemove(true);
    try {
      await deleteBannerSlide(removing.id);
      setSlides((list) => list.filter((x) => x.id !== removing.id));
      toast.success('Slide removed.');
      setRemoving(null);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not remove the slide.'));
    } finally { setBusyRemove(false); }
  };

  const on = slides.filter((s) => s.active).length;

  return (
    <section className="space-y-5" aria-labelledby="banner-slides-title" data-testid="banner-slides-panel">
      <div>
        <h2 id="banner-slides-title" className="text-lg font-bold">Banner slides</h2>
        <p className="text-sm text-muted-foreground">
          The slides at the top of the feed, in this order. {on} of {maxActive} on. Nine are built in (the landing page’s videos): reorder them or switch them off. With every slide off, the feed shows “Build your mini website”.
        </p>
      </div>

      <SlideForm onCreated={load} />

      <div className="space-y-2">
        <h3 className="text-sm font-bold">Slides ({slides.length})</h3>
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…</p>
        ) : slides.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No slides yet. Add the first one above.</p>
        ) : (
          <ol className="space-y-2" data-testid="banner-slide-list">
            {slides.map((s, i) => {
              const thumb = s.thumbnail_url || (s.kind === 'youtube' ? youtubeThumbnail(s.youtube_url) : null);
              return (
                <li
                  key={s.id}
                  draggable
                  onDragStart={() => { dragId.current = s.id; }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    const from = slides.findIndex((x) => x.id === dragId.current);
                    dragId.current = null;
                    if (from < 0 || from === i) return;
                    const next = [...slides];
                    const [item] = next.splice(from, 1);
                    next.splice(i, 0, item);
                    void saveOrder(next, item);
                  }}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border p-2 sm:flex-nowrap sm:gap-3 ${s.active ? 'border-border bg-card' : 'border-dashed border-border bg-secondary/60'}`}
                >
                  <GripVertical className="hidden h-5 w-5 shrink-0 cursor-grab text-muted-foreground sm:block" aria-hidden="true" />
                  <span className="w-5 shrink-0 text-center text-xs font-bold text-muted-foreground">{i + 1}</span>
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className={`aspect-[8/3] w-20 shrink-0 rounded-lg object-cover sm:w-28 ${s.active ? '' : 'opacity-50 grayscale'}`} />
                  ) : <span className="aspect-[8/3] w-20 shrink-0 rounded-lg bg-muted sm:w-28" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.title_en}</p>
                    {s.title_am && <p className="truncate text-xs text-muted-foreground" lang="am">{s.title_am}</p>}
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      {s.kind === 'youtube' ? <><MonitorPlay className="h-3 w-3" aria-hidden="true" /> YouTube</> : <><Film className="h-3 w-3" aria-hidden="true" /> Uploaded video</>}
                      {s.builtin_key && <span className="ml-1 rounded-full bg-primary-subtle px-1.5 py-px text-[10px] font-bold text-primary">Built-in</span>}
                      {!s.active && <span className="ml-1 rounded-full bg-foreground px-1.5 py-px text-[10px] font-bold text-background">Off</span>}
                    </p>
                  </div>
                  <div className="flex w-full shrink-0 items-center justify-end gap-1 border-t border-border pt-1 sm:w-auto sm:border-t-0 sm:pt-0">
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move “${s.title_en}” up`}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9" disabled={i === slides.length - 1} onClick={() => move(i, 1)} aria-label={`Move “${s.title_en}” down`}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Button>
                    <Switch checked={s.active} onCheckedChange={(v: boolean) => toggle(s, v)} aria-label={`Show “${s.title_en}” in the banner`} />
                    {s.builtin_key
                      ? <span className="w-9" aria-hidden="true" />
                      : <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => setRemoving(s)} aria-label={`Remove “${s.title_en}”`}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="sr-only" aria-live="polite">{announce}</p>
      </div>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title="Remove this slide?"
        description={removing ? `“${removing.title_en}” leaves the banner. Switch it off instead to keep it for later.` : ''}
        confirmLabel="Remove"
        busy={busyRemove}
        onConfirm={remove}
      />
    </section>
  );
}
