'use client';
/**
 * Editing from Studio's Live preview (owner, 17 Dec 2026; flag
 * `studio_preview_editing`). Each section of the preview sits in a frame with
 * a small toolbar: Edit, Move up, Move down, Delete (asks first) and Add a
 * section below. The same actions as the Sections list and the form, so the
 * two ways stay in step: both change the one list of sections in Studio.
 *
 * The toolbar shows on hover, on keyboard focus and on the chosen section
 * (a tap chooses one, for touch screens). Its buttons are always in the tab
 * order, so it works without a mouse.
 */
import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, PenLine, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import type { SectionType } from '@/lib/builderSections';
import { SECTION_GROUPS, SectionIcon, TierBadge } from '@/components/showroom/studio/SectionsPanel';
import InlineTextEditor from '@/components/showroom/studio/InlineTextEditor';
import InlinePhotoControls, { type PlacedPhoto } from '@/components/showroom/studio/InlinePhotoControls';
import { findPhotoElements, photoSlots, slotValue, type PhotoSlot } from '@/lib/inlinePhotos';
import { inlineTextFields, markInlineFields, type InlineField } from '@/lib/inlineTextFields';

/** What the preview can ask Studio to do with a section, by its key. */
export interface PreviewEditing {
  /** The section chosen in the list or the preview (outlined). */
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onEdit: (key: string, opener: HTMLElement | null) => void;
  onMove: (key: string, dir: -1 | 1) => void;
  /** Called only after the owner confirms. */
  onRemove: (key: string) => void;
  onAddAfter: (key: string, newKey: string) => void;
  /** Every section key on the page, to offer only the others under Add. */
  activeSections: string[];
  /**
   * Type on the page (flag studio_inline_text, DECISIONS 2026-12-18): a
   * click on a section's words opens a typing box over them. Each change
   * goes to the same field as the form. Left out, words are not typable.
   */
  onFieldChange?: (key: string, value: unknown) => void;
  /** A typing box opened: Studio remembers where Undo stands. */
  onTypingStart?: () => void;
  /**
   * Esc in the typing box: the field gets its words back and Undo returns to
   * where it stood when typing started (no empty or cancelled Undo step).
   */
  onFieldRevert?: (key: string, value: unknown) => void;
  /**
   * Also the words of list entries: item names, descriptions and prices, plans,
   * questions … (flag studio_inline_items, DECISIONS 2026-12-18, part 3). Saved
   * by replacing only that entry in its list.
   */
  listText?: boolean;
  /**
   * Photos on the page (flag studio_inline_photos, DECISIONS 2026-12-18): each
   * photo of the chosen or pointed-at section gets Change photo and Remove.
   * The value is the photo's address, or a whole list when the photo is in one.
   */
  onPhotoChange?: (key: string, value: unknown) => void;
}

interface FrameProps {
  sectionKey: string;
  /** The section's fields as the preview draws them (to find its words on the page). */
  data?: Record<string, unknown>;
  index: number;
  count: number;
  editing: PreviewEditing;
  children: React.ReactNode;
}

const toolBtn = 'flex h-9 w-9 items-center justify-center rounded-md text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30 disabled:hover:bg-transparent';

/** "Add a section below": the sections not on the page yet, grouped as in the Sections list. */
function AddSectionPicker({ after, label, editing }: { after: string; label: string; editing: PreviewEditing }) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchId = useId();
  const q = query.trim().toLowerCase();
  const groups = SECTION_GROUPS.map((g) => ({
    ...g,
    available: g.keys.map((k) => getSection(k)).filter((s): s is SectionType => Boolean(s)
      && !editing.activeSections.includes(s!.key)
      && (!q || `${s!.label} ${s!.key} ${s!.purpose ?? ''}`.toLowerCase().includes(q))),
  })).filter((g) => g.available.length > 0);

  return (
    <Popover open={open} onOpenChange={(o: boolean) => { setOpen(o); if (!o) setQuery(''); }}>
      <PopoverTrigger asChild>
        <button type="button" className={toolBtn} aria-label={t('studio.previewEdit.addBelow', { name: label })} title={t('studio.previewEdit.addBelow', { name: label })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-2rem))] p-0">
        <div className="border-b border-border px-3 py-2">
          <p className="text-sm font-bold">{t('studio.previewEdit.addTitle', { name: label })}</p>
          <label htmlFor={searchId} className="sr-only">{t('studio.findSection')}</label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off"
              placeholder={t('studio.findSectionPlaceholder')}
              className="h-10 w-full rounded-lg border border-border bg-background pl-8 pr-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto overscroll-contain py-1" data-testid="preview-add-picker">
          {groups.length === 0 && (
            <p role="status" className="px-3 py-3 text-sm text-muted-foreground">
              {q ? t('studio.noSectionMatch', { query: query.trim() }) : t('studio.previewEdit.noneLeft')}
            </p>
          )}
          {groups.map((g) => (
            <section key={g.id} aria-label={t(g.title)}>
              <h3 className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t(g.title)}</h3>
              <ul>
                {g.available.map((sec) => (
                  <li key={sec.key}>
                    <button type="button" onClick={() => { setOpen(false); setQuery(''); editing.onAddAfter(after, sec.key); }}
                      aria-label={t('studio.addSection', { name: sec.label })}
                      className="flex min-h-11 w-full items-center gap-2 px-3 py-1 text-left hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:outline-none">
                      <SectionIcon icon={sec.icon} />
                      <span className="min-w-0 flex-1 truncate text-sm">{sec.label}</span>
                      <TierBadge tier={sec.tier} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function PreviewSectionFrame({ sectionKey, data, index, count, editing, children }: FrameProps) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const [confirming, setConfirming] = useState(false);
  const label = getSection(sectionKey)?.label ?? sectionKey;
  const selected = editing.selectedKey === sectionKey;
  const frameRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState<{ field: InlineField; target: HTMLElement; value: string } | null>(null);
  const canType = Boolean(editing.onFieldChange && data);
  const fields = canType ? inlineTextFields(sectionKey, data!, Boolean(editing.listText)) : [];
  const localFields = getSection(sectionKey)?.fields;
  const labelOf = (key: string) => localFields?.find((f) => f.key === key)?.label ?? key;
  /** "Price (Linen shirt)" for words of a list entry; the field's own label otherwise. */
  const typingLabel = (f: InlineField) => {
    if (f.index === undefined || !f.sub) return labelOf(f.field);
    const list = localFields?.find((x) => x.key === f.field);
    const sub = list?.itemFields?.find((x) => x.key === f.sub)?.label ?? f.sub;
    const entry = (data?.[f.field] as Array<Record<string, unknown>> | undefined)?.[f.index];
    const entryName = entry ? [entry.name, entry.title, entry.question].find((v) => typeof v === 'string' && v.trim()) as string | undefined : undefined;
    return t('studio.inlineEdit.listLabel', { field: sub, entry: entryName?.trim() || t('studio.inlinePhoto.listLabel', { label: list?.label ?? f.field, n: f.index + 1 }) });
  };

  // Photos: buttons on each photo while the section is chosen or pointed at.
  const [hovered, setHovered] = useState(false);
  const [photos, setPhotos] = useState<PlacedPhoto[]>([]);
  const [layoutTick, setLayoutTick] = useState(0);
  const canPhoto = Boolean(editing.onPhotoChange && data);
  const showPhotos = canPhoto && (selected || hovered);
  useLayoutEffect(() => {
    const root = frameRef.current;
    let next: PlacedPhoto[] = [];
    if (root && showPhotos && data) {
      const label = (key: string) => localFields?.find((f) => f.key === key)?.label ?? key;
      const f = root.getBoundingClientRect();
      next = findPhotoElements(root, photoSlots(sectionKey, data), toolbarRef.current).map(({ slot, img }) => {
        const r = img.getBoundingClientRect();
        // A photo in a list is named after its entry (an item's name), else "Items 2".
        const entry = slot.index === undefined ? null : (data[slot.field] as Array<Record<string, unknown>> | undefined)?.[slot.index];
        const entryName = entry ? [entry.name, entry.title, entry.caption].find((v) => typeof v === 'string' && v.trim()) as string | undefined : undefined;
        const name = slot.index === undefined ? label(slot.field) : entryName?.trim() || t('studio.inlinePhoto.listLabel', { label: label(slot.field), n: slot.index + 1 });
        return { slot, name, left: Math.max(0, r.left - f.left), top: Math.max(0, r.top - f.top) };
      });
    }
    // Only a real change updates (no render loop).
    setPhotos((prev) => (next.length === prev.length && next.every((p, i) => p.slot.field === prev[i].slot.field && p.slot.index === prev[i].slot.index
      && p.slot.sub === prev[i].slot.sub && p.name === prev[i].name && Math.abs(p.left - prev[i].left) < 1 && Math.abs(p.top - prev[i].top) < 1) ? prev : next));
  }, [showPhotos, data, sectionKey, layoutTick, localFields, t]);
  // Pictures load and the page reflows: place the buttons again.
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root || !showPhotos) return;
    const bump = () => setLayoutTick((n) => n + 1);
    const ro = new ResizeObserver(bump);
    ro.observe(root);
    root.addEventListener('load', bump, true);
    return () => { ro.disconnect(); root.removeEventListener('load', bump, true); };
  }, [showPhotos]);
  const savePhoto = (slot: PhotoSlot, url: string) => {
    editing.onSelect(sectionKey);
    editing.onPhotoChange?.(slot.field, slotValue(slot, data ?? {}, url));
  };

  // After each render, mark the words that can be typed in (the page is drawn
  // by the site's own code, so this finds them rather than changing it).
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root) return;
    if (!canType) { root.querySelectorAll('[data-inline-field]').forEach((el) => el.removeAttribute('data-inline-field')); return; }
    markInlineFields(root, fields, toolbarRef.current);
  });

  /** A click on words that can be typed in opens the typing box instead of the page's own action. */
  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canType || !e.currentTarget.contains(e.target as Node)) return;
    const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-inline-field]');
    if (!hit || !e.currentTarget.contains(hit) || toolbarRef.current?.contains(hit)) return;
    const f = fields.find((x) => x.key === hit.getAttribute('data-inline-field'));
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    editing.onSelect(sectionKey);
    editing.onTypingStart?.();
    setTyping({ field: { ...f, label: typingLabel(f) }, target: hit, value: f.value });
  };

  return (
    <div
      ref={frameRef}
      onClickCapture={onClickCapture}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      id={`preview-section-${sectionKey}`}
      data-preview-section={sectionKey}
      data-selected={selected || undefined}
      // A click on the section chooses it (and shows it in the list and form);
      // clicks on the toolbar are its own.
      onClick={(e) => {
        // Portalled dialogs and menus bubble here through React: only real clicks on the page count.
        if (!e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest('[data-preview-toolbar]')) return;
        editing.onSelect(sectionKey);
      }}
      className={`group/frame relative scroll-mt-2 outline-offset-[-2px] ${selected
        ? 'outline-2 outline-solid outline-primary'
        : 'hover:outline-2 hover:outline-dashed hover:outline-primary/60 focus-within:outline-2 focus-within:outline-dashed focus-within:outline-primary/60'}`}
    >
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label={t('studio.previewEdit.toolbar', { name: label })}
        data-preview-toolbar=""
        className={`absolute right-2 top-2 z-20 flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 font-sans text-foreground shadow-lg transition-opacity
          ${selected ? 'opacity-100' : 'opacity-0 group-hover/frame:opacity-100 focus-within:opacity-100'}`}
      >
        <span className="max-w-[8rem] truncate px-2 text-xs font-semibold" aria-hidden="true">{label}</span>
        <button type="button" className={toolBtn} onClick={(e) => editing.onEdit(sectionKey, e.currentTarget)}
          aria-label={t('studio.previewEdit.edit', { name: label })} title={t('studio.previewEdit.edit', { name: label })}>
          <PenLine className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className={toolBtn} onClick={() => editing.onMove(sectionKey, -1)} disabled={index === 0}
          aria-label={t('studio.moveUp', { name: label })} title={t('studio.moveUp', { name: label })}>
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" className={toolBtn} onClick={() => editing.onMove(sectionKey, 1)} disabled={index === count - 1}
          aria-label={t('studio.moveDown', { name: label })} title={t('studio.moveDown', { name: label })}>
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
        <AddSectionPicker after={sectionKey} label={label} editing={editing} />
        <button type="button" className={`${toolBtn} hover:bg-destructive-subtle hover:text-destructive`} onClick={() => setConfirming(true)}
          aria-label={t('studio.removeSection', { name: label })} title={t('studio.removeSection', { name: label })}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {children}
      {showPhotos && <InlinePhotoControls photos={photos} onSave={savePhoto} onStart={() => editing.onSelect(sectionKey)} />}
      {typing && frameRef.current && editing.onFieldChange && (
        <InlineTextEditor
          frame={frameRef.current}
          target={typing.target}
          field={typing.field}
          value={typing.value}
          onChange={(v) => editing.onFieldChange!(typing.field.field,
            typing.field.index === undefined ? v : slotValue(typing.field, data ?? {}, v))}
          onRevert={editing.onFieldRevert ? (v) => editing.onFieldRevert!(typing.field.field,
            typing.field.index === undefined ? v : slotValue(typing.field, data ?? {}, v)) : undefined}
          onClose={() => setTyping(null)}
        />
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('studio.previewEdit.confirmTitle', { name: label })}
        description={t('studio.previewEdit.confirmBody')}
        confirmLabel={t('studio.previewEdit.confirmAction')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => editing.onRemove(sectionKey)}
      />
    </div>
  );
}
