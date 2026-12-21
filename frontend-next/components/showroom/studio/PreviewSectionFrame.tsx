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
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowDown, ArrowUp, GripVertical, PenLine, Plus, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import WordsMenu, { type WordsEntry } from '@/components/showroom/studio/WordsMenu';
import SectionSettings, { HeldValue, SettingsPanel } from '@/components/showroom/studio/SectionSettings';
import { OFF_PAGE_WORDS, itemPageWordFields, itemSettingsFields, pageWordFields, settingsFields } from '@/lib/inlineSettings';
import { ItemField } from '@/components/showroom/BuilderForm';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import type { SectionType } from '@/lib/builderSections';
import { SECTION_GROUPS, SectionIcon, TierBadge, addSectionName } from '@/components/showroom/studio/SectionsPanel';
import InlineTextEditor from '@/components/showroom/studio/InlineTextEditor';
import InlinePhotoControls, { COMPACT_PHOTO_WIDTH, type PlacedPhoto } from '@/components/showroom/studio/InlinePhotoControls';
import { findPhotoElements, photoSlots, slotValue, type PhotoSlot } from '@/lib/inlinePhotos';
import { emptyTextFields, findTextElement, inlineTextFields, markInlineFields, standInFor, type InlineField } from '@/lib/inlineTextFields';
import InlineItemControls, { type ItemAction, type PlacedItem } from '@/components/showroom/studio/InlineItemControls';
import { copyItem, emptyItem, findItemElements, itemName, listFieldOf, moveItem, removeItem } from '@/lib/inlineListItems';
import { addItemLabel } from '@/lib/sectionText';
import { startPreviewDrag } from '@/lib/previewSectionDrag';
import { ITEM_HOLD_MS, moveItemBefore, placeAfterMove, startItemDrag } from '@/lib/previewItemDrag';
import InlineDetailEditor from '@/components/showroom/studio/InlineDetailEditor';
import { detailFields, findDetailElement, type DetailField } from '@/lib/inlineDetails';
import type { SelectionStore } from '@/lib/selectionStore';

/** What the preview can ask Studio to do with a section, by its key. */
export interface PreviewEditing {
  /** The section chosen in the list or the preview (outlined). */
  selectedKey: string | null;
  /**
   * The chosen section, as a store each frame listens to (Step 7, typing
   * speed). When given, it is used in place of selectedKey, so Studio can keep
   * this object (and the whole preview) unchanged when another section is chosen.
   */
  selection?: SelectionStore;
  /** Each list item's toolbar has a grip to drag it to a new place (flag studio_item_drag, Step 8). */
  itemDrag?: boolean;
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
   * Facts inside a longer line ("2019 · Diesel", "Licence no. 4512") can be
   * typed over too (flag studio_page_words, DECISIONS 2026-12-21, Step 10
   * part 1): BuilderPreview then draws each in its own span
   * (components/showroom/ValueText.tsx), so the usual search finds it.
   */
  pageWords?: boolean;
  /**
   * Photos on the page (flag studio_inline_photos, DECISIONS 2026-12-18): each
   * photo of the chosen or pointed-at section gets Change photo and Remove.
   * The value is the photo's address, or a whole list when the photo is in one.
   */
  onPhotoChange?: (key: string, value: unknown) => void;
  /**
   * List items on the page (flag studio_inline_list_items, DECISIONS
   * 2026-12-18, Step 3): each item of the chosen or pointed-at section gets
   * Move earlier, Move later, Copy and Delete. The value is the whole new list.
   */
  onListChange?: (key: string, list: unknown[]) => void;
  /**
   * After "Add item" on the page: open the new, empty item where it is filled
   * in (the form, or the one-section panel when the form is hidden), at its first field.
   */
  onOpenItem?: (sectionKey: string, listKey: string, index: number, opener: HTMLElement | null) => void;
  /** Sections whose list comes from a connected data source: no item buttons (the form hides that list too). */
  lockedLists?: string[];
  /**
   * Drag a section by the grip in its toolbar (flag studio_section_drag,
   * Step 4 part 2): it lands before `before`, or at the end when null. Left
   * out (and on phones), sections move with the arrows only.
   */
  onReorder?: (key: string, before: string | null) => void;
  /**
   * "Add …" for the chosen section's empty words (flag
   * studio_add_missing_words, Step 5 part 1). Needs onFieldChange.
   */
  addWords?: boolean;
  /**
   * A "Words" button in each section's toolbar (flag studio_words_menu, Step 6
   * part 2): a menu of the section's words and links for keyboard and
   * screen-reader users, each opening the box a click or chip opens.
   */
  wordsMenu?: boolean;
  /** Puts a stand-in into an empty field for "Add …": the next keystroke joins its Undo step. */
  onFieldStandIn?: (key: string, value: unknown) => void;
  /**
   * Contact details and links on the page (flag studio_inline_details, Step 5
   * part 2): a phone, WhatsApp, email, social or video link, checked like the
   * form; each save is its own Undo step. Left out, they change in the form.
   */
  onDetailChange?: (key: string, value: string) => void;
  /**
   * Settings on the page (flag studio_inline_settings, Step 9): a Settings
   * button in the toolbar of a section with switches, dates or opening hours
   * opens them with the form's controls. Each change is an Undo step.
   */
  onSettingChange?: (key: string, value: unknown) => void;
  /** The phone layout: the settings open in a sheet from the bottom of the screen. */
  settingsSheet?: boolean;
  /**
   * Computers and tablets (flag studio_settings_beside, Step 11): a Settings
   * panel opens beside its section when there is room, so it does not cover
   * the page it changes.
   */
  settingsBeside?: boolean;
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

const chipClass = 'inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-primary/60 bg-card px-2.5 text-xs font-semibold text-primary shadow hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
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
              <h3 className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t(g.title)}</h3>
              <ul>
                {g.available.map((sec) => (
                  <li key={sec.key}>
                    <button type="button" onClick={() => { setOpen(false); setQuery(''); editing.onAddAfter(after, sec.key); }}
                      aria-label={addSectionName(t as never, sec)}
                      className="flex min-h-11 w-full items-center gap-2 px-3 py-1 text-left hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:outline-none">
                      <SectionIcon icon={sec.icon} />
                      <span className="min-w-0 flex-1 truncate text-sm">{sec.label}</span>
                      {' '}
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

/** No store given: the frame reads editing.selectedKey. */
const NO_SELECTION: SelectionStore = { get: () => null, set: () => {}, subscribe: () => () => {} };

export default function PreviewSectionFrame({ sectionKey, data, index, count, editing, children }: FrameProps) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  const [confirming, setConfirming] = useState(false);
  const label = getSection(sectionKey)?.label ?? sectionKey;
  const store = editing.selection ?? NO_SELECTION;
  const chosenInStore = useSyncExternalStore(store.subscribe, () => store.get() === sectionKey, () => store.get() === sectionKey);
  const selected = editing.selection ? chosenInStore : editing.selectedKey === sectionKey;
  const frameRef = useRef<HTMLDivElement>(null);
  // Dragging by the grip (Step 4 part 2). The arrows stay the keyboard way.
  const [dragNote, setDragNote] = useState('');
  const stopDrag = useRef<(() => void) | null>(null);
  const announceMove = useRef(false);
  useEffect(() => () => stopDrag.current?.(), []);
  useEffect(() => {
    // After a drop the frame re-renders in its new place: say where it is now.
    if (!announceMove.current) return;
    announceMove.current = false;
    setDragNote(t('studio.sectionDrag.moved', { name: label, n: index + 1, count }));
  }, [index, count, label, t]);
  const startDrag = (e: React.PointerEvent) => {
    const frame = frameRef.current;
    if (!editing.onReorder || !frame || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    setDragNote('');
    stopDrag.current = startPreviewDrag({
      frame,
      pointerId: e.pointerId,
      startY: e.clientY,
      onDrop: (before) => {
        stopDrag.current = null;
        announceMove.current = true;
        editing.onReorder?.(sectionKey, before);
      },
      onCancel: (byEsc) => {
        stopDrag.current = null;
        if (byEsc) setDragNote(t('studio.sectionDrag.cancelled', { name: label, n: index + 1 }));
      },
    });
  };
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState<{ field: InlineField; target: HTMLElement; value: string; fresh?: boolean; fromMenu?: string } | null>(null);
  const canType = Boolean(editing.onFieldChange && data);
  const listText = Boolean(editing.listText);
  const fields = useMemo(() => (canType && data ? inlineTextFields(sectionKey, data, listText) : []), [canType, sectionKey, data, listText]);
  const localFields = getSection(sectionKey)?.fields;
  const settings = useMemo(() => settingsFields(localFields), [localFields]);
  const labelOf = (key: string) => localFields?.find((f) => f.key === key)?.label ?? key;

  // Words the page does not show (Step 10 part 2, flag studio_page_words) go in
  // the Settings panels. Which words the page shows is read after each render,
  // from the words marked for typing (`marked`, "field" or "list.index.field").
  const pageWordsOn = Boolean(editing.pageWords && editing.onSettingChange && canType);
  const [markedText, setMarkedText] = useState('');
  const marked = useMemo(() => new Set(markedText ? markedText.split('\n') : []), [markedText]);
  const sectionWords = pageWordsOn ? pageWordFields(sectionKey, data, (k) => marked.has(k)) : [];
  const offPage = pageWordsOn ? OFF_PAGE_WORDS[sectionKey] ?? [] : [];
  const panelFields = (localFields ?? []).filter((f) => settings.some((s) => s.key === f.key) || sectionWords.includes(f.key));
  const settingsIdBase = useId();
  const [sectionPanel, setSectionPanel] = useState<{ open: boolean; focus: string | null }>({ open: false, focus: null });

  // "Add …" for empty words (Step 5 part 1): on the chosen section only. A
  // tap puts the field's name in as a stand-in so the page draws it, then the
  // typing box opens over it, empty. Esc, or leaving it empty, puts it back
  // with no Undo step. If the section does not draw these words on its own,
  // the form opens at the section instead.
  const missing = canType && editing.addWords && selected && !typing ? emptyTextFields(sectionKey, data!).filter((f) => !offPage.includes(f.key)) : [];
  const typedRef = useRef<string | undefined>(undefined);
  const pendingAdd = useRef<{ field: InlineField; marker: string; opener: HTMLElement | null; fromMenu?: string } | null>(null);
  const [addNote, setAddNote] = useState('');
  const startAdd = (f: InlineField, opener: HTMLElement | null, fromMenu?: string) => {
    if (!editing.onFieldChange) return;
    // The field's name, with an invisible word joiner so it is told apart from the same words elsewhere.
    const name = labelOf(f.key);
    const marker = standInFor(name);
    editing.onSelect(sectionKey);
    editing.onTypingStart?.();
    setAddNote('');
    pendingAdd.current = { field: { ...f, label: name }, marker, opener, fromMenu };
    (editing.onFieldStandIn ?? editing.onFieldChange)(f.field, marker);
  };
  useLayoutEffect(() => {
    const p = pendingAdd.current;
    const root = frameRef.current;
    if (!p || !root) return;
    // Runs when the section's words change: wait for the stand-in to arrive.
    if (data?.[p.field.field] !== p.marker) return;
    pendingAdd.current = null;
    const el = findTextElement(root, p.marker, toolbarRef.current);
    if (el) { setTyping({ field: p.field, target: el, value: '', fresh: true, fromMenu: p.fromMenu }); return; }
    (editing.onFieldRevert ?? editing.onFieldChange)?.(p.field.field, '');
    setAddNote(t('studio.addWords.inForm', { field: p.field.label }));
    editing.onEdit(sectionKey, p.opener);
  }, [data, editing, sectionKey, t]);

  // Contact details and links (Step 5 part 2): a click on a phone, email,
  // WhatsApp or social link opens a small box (instead of following the link);
  // the ones not on the page as a link get "Add …" or "Change …" chips.
  const canDetails = Boolean(editing.onDetailChange && data);
  const details = useMemo(() => (canDetails && data ? detailFields(sectionKey, data) : []), [canDetails, sectionKey, data]);
  const [detail, setDetail] = useState<{ field: DetailField; anchor: HTMLElement; fromMenu?: string } | null>(null);
  const [detailsOnPage, setDetailsOnPage] = useState('');
  const [detailNote, setDetailNote] = useState('');
  const detailHintId = useId();
  // Typing speed (Step 7): the page's words and links are looked for again only
  // when the section's drawing changed (its words, a list, a link) or what is
  // looked for changed. Choosing another section redraws all 51 frames; this
  // keeps that from searching every section's page each time.
  const contentRef = useRef<HTMLDivElement>(null);
  const pageWatch = useRef<{ observer: MutationObserver | null; changed: boolean; key: unknown[]; dirty: boolean }>({ observer: null, changed: true, key: [], dirty: true });
  useLayoutEffect(() => {
    const el = contentRef.current;
    const w = pageWatch.current;
    if (!el || typeof MutationObserver === 'undefined') return;
    w.observer = new MutationObserver(() => { w.changed = true; });
    w.observer.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href', 'src'] });
    return () => { w.observer?.disconnect(); w.observer = null; w.changed = true; };
  }, []);
  useLayoutEffect(() => {
    const w = pageWatch.current;
    const key = [fields, details, canType];
    const pending = w.observer ? w.observer.takeRecords().length > 0 : true;
    w.dirty = w.changed || pending || key.some((v, i) => v !== w.key[i]);
    w.changed = false;
    w.key = key;
  });
  // Runs after every render on purpose: the published section redraws its links
  // whenever its words change. It sets state only when the set of links found
  // changes, so it cannot loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root || !pageWatch.current.dirty) return;
    root.querySelectorAll('[data-inline-detail]').forEach((el) => {
      el.removeAttribute('data-inline-detail');
      el.removeAttribute('aria-describedby');
    });
    const found: string[] = [];
    for (const d of details) {
      const el = findDetailElement(root, d, toolbarRef.current);
      if (!el) continue;
      el.setAttribute('data-inline-detail', d.key);
      el.setAttribute('aria-describedby', detailHintId);
      found.push(d.key);
    }
    const joined = found.join(',');
    if (joined !== detailsOnPage) setDetailsOnPage(joined);
  });
  const detailChips = canDetails && selected && !typing && !detail
    ? details.filter((d) => !detailsOnPage.split(',').includes(d.key)) : [];
  const openDetail = (key: string, anchor: HTMLElement, fromMenu?: string) => {
    const field = details.find((d) => d.key === key);
    if (!field) return;
    editing.onSelect(sectionKey);
    setDetailNote('');
    setDetail({ field, anchor, fromMenu });
  };
  // Focus goes back once a box has closed and the page has redrawn (Studio
  // hands the preview its words a moment later, useDeferredValue): to the link
  // (or the new one after a save), else the field's chip, else the first chip,
  // else the section's tools. Never left on the page's body (WCAG 2.4.3).
  const refocus = useRef<{ key: string; kind: 'detail' | 'word'; anchor: HTMLElement | null; expect?: string; at: number; menu?: string } | null>(null);
  const savedDetail = useRef<string | undefined>(undefined);
  const closeDetail = () => {
    if (detail) refocus.current = { key: detail.field.key, kind: 'detail', anchor: detail.anchor, expect: savedDetail.current, at: Date.now(), menu: detail.fromMenu };
    savedDetail.current = undefined;
    setDetail(null);
  };
  // Runs after every render, after the links are marked above.
  useLayoutEffect(() => {
    const r = refocus.current;
    if (!r || detail || typing) return;
    if (Date.now() - r.at > 2000) { refocus.current = null; return; }
    if (r.expect !== undefined && String(data?.[r.key] ?? '') !== r.expect) return; // not redrawn yet
    const root = frameRef.current;
    // The link has gone but its chip is not drawn yet (the next render adds it).
    if (r.kind === 'detail' && !root?.querySelector(`[data-inline-detail="${r.key}"]`)
      && detailsOnPage.split(',').includes(r.key)) return;
    refocus.current = null;
    // A box opened from a Words menu gives focus back to that menu's button (found again: it may be redrawn).
    const back = (r.menu && root?.querySelector<HTMLElement>(r.menu))
      || (r.kind === 'detail' && root?.querySelector<HTMLElement>(`[data-inline-detail="${r.key}"]`))
      || root?.querySelector<HTMLElement>(`[data-add-${r.kind === 'detail' ? 'detail' : 'word'}="${r.key}"]`)
      || (r.anchor?.isConnected ? r.anchor : null)
      || root?.querySelector<HTMLElement>('[data-add-word], [data-add-detail]')
      || toolbarRef.current?.querySelector<HTMLElement>('button');
    back?.focus({ preventScroll: true });
  });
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
  const savePhoto = (slot: PhotoSlot, url: string) => {
    editing.onSelect(sectionKey);
    editing.onPhotoChange?.(slot.field, slotValue(slot, data ?? {}, url));
  };

  // List items: Move, Copy and Delete on each item of the chosen or pointed-at section.
  const listField = listFieldOf(sectionKey);
  const listItems = listField && Array.isArray(data?.[listField.key]) ? (data![listField.key] as unknown[]) : [];
  const canItems = Boolean(editing.onListChange && data && listField && !editing.lockedLists?.includes(sectionKey));
  const [focusWithin, setFocusWithin] = useState(false);
  const showItems = canItems && (selected || hovered || focusWithin);
  // Each item's own settings (Step 9 part 2), with the form's item fields; groups the form hides stay hidden.
  const farmUnits = useFeatureFlag('farm-units', true);
  const exportLots = useFeatureFlag('export-lots', true);
  const listDef = listField ? localFields?.find((f) => f.key === listField.key) : undefined;
  const itemChoices = useFeatureFlag('item-choices', true);
  const itemSettings = useMemo(() => (editing.onSettingChange && listDef
    ? itemSettingsFields(listDef.itemFields, { sell: farmUnits, lot: exportLots }) : []),
  [editing.onSettingChange, listDef, farmUnits, exportLots]);
  // An item's words not on the page (Step 10 part 2), and the item whose panel is open from its Words menu.
  const itemWordsFor = (index: number) => (pageWordsOn && listDef && listField
    ? itemPageWordFields(listField.key, listDef.itemFields, listItems[index], index, (k) => marked.has(k), { sell: farmUnits, lot: exportLots, choices: itemChoices })
    : []);
  const [itemPanel, setItemPanel] = useState<{ index: number; focus: string | null } | null>(null);
  // The item buttons went away (another section chosen): the panel does not come back by itself.
  useEffect(() => { if (!showItems) setItemPanel(null); }, [showItems]);
  /** Typed words: quick repeats share one Undo step, as typing on the page does. */
  const setItemWord = (index: number, key: string, value: unknown) => {
    if (!listField || !editing.onSettingChange) return;
    const next = listItems.map((it, i) => (i === index && it && typeof it === 'object' ? { ...(it as Record<string, unknown>), [key]: value } : it));
    editing.onSelect(sectionKey);
    editing.onSettingChange(listField.key, next);
  };
  const setItemSetting = (index: number, key: string, value: unknown) => {
    if (!listField || !editing.onListChange) return;
    const next = listItems.map((it, i) => (i === index && it && typeof it === 'object' ? { ...(it as Record<string, unknown>), [key]: value } : it));
    editing.onSelect(sectionKey);
    editing.onListChange(listField.key, next);
  };
  const itemSettingsPanel = (itemSettings.length || pageWordsOn) && listField && listDef ? (it: { index: number; name: string }, className: string) => {
    const words = itemWordsFor(it.index);
    // The form's order: settings and words together.
    const subs = (listDef.itemFields ?? []).filter((x) => itemSettings.includes(x) || words.some((w) => w.key === x.key));
    if (!subs.length) return null;
    const open = itemPanel?.index === it.index;
    return (
      <SettingsPanel name={it.name} sheet={editing.settingsSheet} beside={editing.settingsBeside} className={className} onOpen={() => editing.onSelect(sectionKey)}
        open={open} focusId={open ? itemPanel?.focus : null}
        onOpenChange={(o) => setItemPanel(o ? { index: it.index, focus: open ? itemPanel?.focus ?? null : null } : null)}>
        {subs.map((sub) => {
          const item = (listItems[it.index] ?? {}) as Record<string, unknown>;
          // Its own ids: the form beside the preview shows the same fields.
          if (itemSettings.includes(sub)) {
            return <ItemField key={sub.key} fieldKey={`preview-${listField.key}`} idx={it.index} sub={sub} item={item} update={setItemSetting} />;
          }
          // Typed words keep what is typed while the preview catches up (HeldValue).
          return (
            <HeldValue key={sub.key} value={item[sub.key]} onChange={(v) => setItemWord(it.index, sub.key, v)}>
              {(v, set) => <ItemField fieldKey={`preview-${listField.key}`} idx={it.index} sub={sub} item={{ ...item, [sub.key]: v }} update={(_i, _k, val) => set(val)} />}
            </HeldValue>
          );
        })}
      </SettingsPanel>
    );
  } : undefined;
  // Pictures load and the page reflows: place the buttons again.
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root || !(showPhotos || showItems)) return;
    const bump = () => setLayoutTick((n) => n + 1);
    const ro = new ResizeObserver(bump);
    ro.observe(root);
    root.addEventListener('load', bump, true);
    return () => { ro.disconnect(); root.removeEventListener('load', bump, true); };
  }, [showPhotos, showItems]);
  const [items, setItems] = useState<PlacedItem[]>([]);
  /** Where "Add item" goes: under the last item, or at the bottom of the section when none shows. */
  const [addAt, setAddAt] = useState<{ left: number; top: number } | null>(null);
  const [activeItem, setActiveItem] = useState<number | null>(null);
  const [itemNote, setItemNote] = useState('');
  const itemBoxes = useRef<Map<number, HTMLElement>>(new Map());
  const pendingFocus = useRef<{ index: number; action: ItemAction } | null>(null);
  /** What the pointer is on: the items are found only once the section is pointed at. */
  const pointerOn = useRef<EventTarget | null>(null);
  /** The kind of pointer last pressed in this section (mouse, pen or touch). */
  const lastPointer = useRef('');
  const nameOfItem = (index: number) => itemName(listItems[index])
    || t('studio.inlinePhoto.listLabel', { label: (listField && localFields?.find((f) => f.key === listField.key)?.label) ?? listField?.label ?? '', n: index + 1 });
  useLayoutEffect(() => {
    const root = frameRef.current;
    let next: PlacedItem[] = [];
    itemBoxes.current = new Map();
    if (root && showItems && data) {
      const f = root.getBoundingClientRect();
      const bar = toolbarRef.current?.getBoundingClientRect();
      itemBoxes.current = findItemElements(root, sectionKey, data, toolbarRef.current);
      const on = pointerOn.current;
      if (on instanceof Node) {
        const hit = Array.from(itemBoxes.current).find(([, el]) => el.contains(on));
        if (hit) setActiveItem(hit[0]);
      }
      next = Array.from(itemBoxes.current).sort(([a], [b]) => a - b).map(([index, el]) => {
        const r = el.getBoundingClientRect();
        let top = Math.max(0, r.top - f.top);
        const right = Math.min(f.width, r.right - f.left);
        // Keep clear of the section's own toolbar in the top-right corner.
        if (bar && bar.width && top < bar.bottom - f.top && right > bar.left - f.left) top = bar.bottom - f.top;
        return { index, name: nameOfItem(index), right, top };
      });
    }
    setItems((prev) => (next.length === prev.length && next.every((p, i) => p.index === prev[i].index && p.name === prev[i].name
      && Math.abs(p.right - prev[i].right) < 1 && Math.abs(p.top - prev[i].top) < 1) ? prev : next));
    let add: { left: number; top: number } | null = null;
    if (root && showItems) {
      const f = root.getBoundingClientRect();
      const boxes = Array.from(itemBoxes.current.values()).map((el) => el.getBoundingClientRect());
      if (boxes.length) {
        const last = boxes.reduce((a, b) => (b.bottom > a.bottom || (b.bottom === a.bottom && b.right > a.right) ? b : a));
        add = { left: last.left - f.left + last.width / 2, top: Math.min(f.height - 44, last.bottom - f.top + 4) };
      } else {
        add = { left: f.width / 2, top: Math.max(0, f.height - 52) };
      }
    }
    setAddAt((prev) => (prev && add && Math.abs(prev.left - add.left) < 1 && Math.abs(prev.top - add.top) < 1) || (!prev && !add) ? prev : add);
    // nameOfItem reads data and the labels, which are deps here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showItems, data, sectionKey, layoutTick, localFields, t]);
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
        let top = Math.max(0, r.top - f.top);
        const left = Math.max(0, r.left - f.left);
        // An item's toolbar sits in the card's top-right corner, and the section's own toolbar in
        // the section's: on a narrow card or a phone the photo's buttons (top-left, about 180 by
        // 36 px) go below it rather than under it.
        const bars = [toolbarRef.current, ...Array.from(root.querySelectorAll<HTMLElement>('[data-item-toolbar]'))];
        for (const bar of bars) {
          if (!bar) continue;
          const b = bar.getBoundingClientRect();
          const x0 = left + 8, y0 = top + 8;
          if (b.width && x0 < b.right - f.left && x0 + 180 > b.left - f.left && y0 < b.bottom - f.top && y0 + 36 > b.top - f.top) top = b.bottom - f.top - 4;
        }
        return { slot, name, left, top, width: r.width };
      });
    }
    // Only a real change updates (no render loop).
    setPhotos((prev) => (next.length === prev.length && next.every((p, i) => p.slot.field === prev[i].slot.field && p.slot.index === prev[i].slot.index
      && p.slot.sub === prev[i].slot.sub && p.name === prev[i].name && Math.abs(p.left - prev[i].left) < 1 && ((p.width ?? 0) >= COMPACT_PHOTO_WIDTH) === ((prev[i].width ?? 0) >= COMPACT_PHOTO_WIDTH) && Math.abs(p.top - prev[i].top) < 1) ? prev : next));
    // items: the item toolbars the photo buttons keep clear of.
  }, [showPhotos, data, sectionKey, layoutTick, localFields, t, items]);
  // After a move, copy or delete, the focus goes to the same item's buttons in their new place.
  useEffect(() => {
    const want = pendingFocus.current;
    const root = frameRef.current;
    if (!want || !root) return;
    pendingFocus.current = null;
    const bar = root.querySelector<HTMLElement>(`[data-item-toolbar="${want.index}"]`);
    const buttons = bar ? Array.from(bar.querySelectorAll<HTMLButtonElement>('button')) : [];
    const target = buttons.find((b) => b.dataset.action === want.action && !b.disabled) ?? buttons.find((b) => !b.disabled);
    if (target) { setActiveItem(want.index); target.focus(); } else toolbarRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [items]);
  const itemAt = (node: EventTarget | null): number | null => {
    if (!(node instanceof Node)) return null;
    // A list photo's own buttons ("items:1:photo") belong to that item.
    const chip = node instanceof Element ? node.closest('[data-inline-photo]')?.getAttribute('data-inline-photo') : null;
    if (chip && listField && chip.startsWith(`${listField.key}:`)) { const n = Number(chip.split(':')[1]); if (Number.isInteger(n)) return n; }
    for (const [index, el] of itemBoxes.current) if (el.contains(node)) return index;
    return null;
  };
  // Dragging an item by its grip (Step 8): one Undo step per drop, announced in the status line.
  const stopItemDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopItemDrag.current?.(), []);
  const startItemGrip = (index: number, e: React.PointerEvent) => {
    if (!listField || !editing.onListChange || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    setItemNote('');
    const list = listItems;
    const name = nameOfItem(index);
    stopItemDrag.current?.();
    stopItemDrag.current = startItemDrag({
      items: Array.from(itemBoxes.current).sort(([a], [b]) => a - b),
      from: index,
      count: list.length,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      // A finger lifts the item after a short press, so a swipe over the grip still scrolls (Step 8 part 2).
      holdMs: e.pointerType === 'touch' ? ITEM_HOLD_MS : 0,
      onStart: () => { try { navigator.vibrate?.(10); } catch { /* not offered */ } },
      onDrop: (before) => {
        stopItemDrag.current = null;
        const next = moveItemBefore(list, index, before);
        if (next === list) return;
        const to = placeAfterMove(index, before, list.length);
        setItemNote(t('studio.inlineItem.moved', { name, n: to + 1, count: list.length }));
        editing.onSelect(sectionKey);
        setActiveItem(to);
        editing.onListChange?.(listField.key, next);
      },
      onCancel: (byEsc) => {
        stopItemDrag.current = null;
        if (byEsc) setItemNote(t('studio.inlineItem.dragCancelled', { name, n: index + 1 }));
      },
    });
  };
  const onItem = (index: number, action: ItemAction | 'add') => {
    if (!listField || !editing.onListChange) return;
    const name = nameOfItem(index);
    const count = listItems.length;
    let next: unknown[];
    let focus = index;
    if (action === 'add') {
      next = [...listItems, emptyItem(sectionKey)];
      setItemNote(t('studio.inlineItem.added'));
      editing.onSelect(sectionKey);
      editing.onListChange(listField.key, next);
      editing.onOpenItem?.(sectionKey, listField.key, next.length - 1, document.activeElement as HTMLElement | null);
      return;
    }
    if (action === 'earlier' || action === 'later') {
      next = moveItem(listItems, index, action === 'earlier' ? -1 : 1);
      focus = index + (action === 'earlier' ? -1 : 1);
      setItemNote(t('studio.inlineItem.moved', { name, n: focus + 1, count }));
    } else if (action === 'copy') {
      next = copyItem(listItems, index);
      setItemNote(t('studio.inlineItem.copied', { name }));
    } else {
      next = removeItem(listItems, index);
      focus = Math.min(index, next.length - 1);
      setItemNote(t('studio.inlineItem.removed', { name }));
    }
    if (next === listItems) return;
    editing.onSelect(sectionKey);
    pendingFocus.current = { index: focus, action };
    editing.onListChange(listField.key, next);
  };

  // After each render, mark the words that can be typed in (the page is drawn
  // by the site's own code, so this finds them rather than changing it).
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root || !pageWatch.current.dirty) return;
    if (!canType) { root.querySelectorAll('[data-inline-field]').forEach((el) => el.removeAttribute('data-inline-field')); return; }
    markInlineFields(root, fields, toolbarRef.current);
  });
  // Which words the page shows, read after they are marked (Step 10 part 2): the rest go in Settings.
  useLayoutEffect(() => {
    const root = frameRef.current;
    if (!root || !pageWordsOn) return;
    const now = Array.from(root.querySelectorAll('[data-inline-field]'), (el) => el.getAttribute('data-inline-field') ?? '').sort().join('\n');
    if (now !== markedText) setMarkedText(now);
  }, [pageWordsOn, fields, data, markedText]);

  // The Words menu (Step 6 part 2): the section's own words and links in the
  // section's field order, each doing what a click or chip does. Built when it
  // opens, from what the page shows then.
  const canWords = Boolean(editing.wordsMenu && data && (canType || canDetails));
  const SECTION_MENU = '[data-preview-toolbar] [data-words-menu]';
  const buildWords = (): WordsEntry[] => {
    const root = frameRef.current;
    if (!root || !data) return [];
    const out: WordsEntry[] = [];
    const empty = canType && editing.addWords ? emptyTextFields(sectionKey, data).filter((f) => !offPage.includes(f.key)) : [];
    for (const lf of localFields ?? []) {
      const name = labelOf(lf.key);
      const word = fields.find((f) => f.key === lf.key && f.index === undefined);
      const det = details.find((d) => d.key === lf.key);
      const add = empty.find((f) => f.key === lf.key);
      if (sectionWords.includes(lf.key)) {
        // Not on the page: the Settings panel opens at it (Step 10 part 2).
        const v = data[lf.key];
        out.push({ key: lf.key, label: name, value: typeof v === 'string' ? v : '', hint: t('studio.wordsMenu.inSettings'), act: () => {
          editing.onSelect(sectionKey);
          setSectionPanel({ open: true, focus: lf.key });
        } });
      } else if (word) {
        const el = root.querySelector<HTMLElement>(`[data-inline-field="${lf.key}"]`);
        out.push({ key: lf.key, label: name, value: word.value, hint: el ? undefined : t('studio.wordsMenu.inForm'), act: (btn) => {
          if (!el?.isConnected) { editing.onEdit(sectionKey, btn); return; }
          editing.onSelect(sectionKey);
          editing.onTypingStart?.();
          setTyping({ field: { ...word, label: typingLabel(word) }, target: el, value: word.value, fromMenu: SECTION_MENU });
        } });
      } else if (add) {
        out.push({ key: lf.key, label: t('studio.addWords.chip', { field: name }), value: '', act: (btn) => startAdd(add, btn, SECTION_MENU) });
      } else if (det) {
        const el = root.querySelector<HTMLElement>(`[data-inline-detail="${lf.key}"]`);
        out.push({ key: lf.key, label: det.value ? name : t('studio.inlineDetail.add', { field: name }), value: det.value,
          act: (btn) => openDetail(lf.key, el?.isConnected ? el : btn, SECTION_MENU) });
      }
    }
    return out;
  };

  // A list entry's own words (Step 6 part 3), from the Words button in its toolbar.
  const buildItemWords = (index: number): WordsEntry[] => {
    const root = frameRef.current;
    if (!root) return [];
    const menu = `[data-item-toolbar="${index}"] [data-words-menu]`;
    const list = localFields?.find((x) => x.key === listField?.key);
    return fields.filter((f) => f.field === listField?.key && f.index === index).map((f) => {
      const el = root.querySelector<HTMLElement>(`[data-inline-field="${f.key}"]`);
      const name = list?.itemFields?.find((x) => x.key === f.sub)?.label ?? f.sub ?? f.key;
      // Not on the page: the item's Settings panel opens at it (Step 10 part 2).
      if (!el && pageWordsOn && listField) {
        return { key: f.key, label: name, value: f.value, hint: t('studio.wordsMenu.inSettings'), act: () => {
          editing.onSelect(sectionKey);
          setItemPanel({ index, focus: `preview-${listField.key}-${index}-${f.sub}` });
        } };
      }
      return { key: f.key, label: name, value: f.value, hint: el ? undefined : t('studio.wordsMenu.inForm'), act: (btn: HTMLElement) => {
        if (!el?.isConnected) { editing.onEdit(sectionKey, btn); return; }
        editing.onSelect(sectionKey);
        editing.onTypingStart?.();
        setTyping({ field: { ...f, label: typingLabel(f) }, target: el, value: f.value, fromMenu: menu });
      } };
    });
  };
  const itemWords = canWords && canType && editing.listText ? buildItemWords : undefined;

  /** A click on words that can be typed in opens the typing box instead of the page's own action. */
  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.target as Node)) return;
    const link = canDetails ? (e.target as HTMLElement).closest<HTMLElement>('[data-inline-detail]') : null;
    if (link && e.currentTarget.contains(link) && !toolbarRef.current?.contains(link)) {
      e.preventDefault();
      e.stopPropagation();
      openDetail(link.getAttribute('data-inline-detail')!, link);
      return;
    }
    if (!canType) return;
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
    // The studio's click-to-edit on the preview is a mouse shortcut; every
    // action has a keyboard route through the section's Edit button, the item
    // toolbars and the add-words chips (audit NB-070).
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      ref={frameRef}
      onClickCapture={onClickCapture}
      onMouseEnter={() => setHovered(true)}
      onPointerDownCapture={(e) => { lastPointer.current = e.pointerType; }}
      onMouseLeave={() => {
        setHovered(false);
        // After a tap, browsers send mouse events for the finger, and a "leave" when the page changes under
        // it: a finger has not left, so the tapped item keeps its buttons (Step 9 part 2).
        if (lastPointer.current === 'touch') return;
        setActiveItem(null); pointerOn.current = null;
      }}
      onMouseOver={(e) => {
        // (Not gated on showItems: entering the section and this first mouseover come together.)
        if (!canItems || (e.target as HTMLElement).closest?.('[data-item-toolbar]')) return;
        pointerOn.current = e.target;
        setActiveItem(itemAt(e.target));
      }}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false); }}
      id={`preview-section-${sectionKey}`}
      data-preview-section={sectionKey}
      data-selected={selected || undefined}
      // A click on the section chooses it (and shows it in the list and form);
      // clicks on the toolbar are its own.
      onClick={(e) => {
        // Portalled dialogs and menus bubble here through React: only real clicks on the page count.
        if (!e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest('[data-preview-toolbar]')) return;
        // A tap on an item shows its buttons (touch screens have no pointer to rest on it). On a section
        // not chosen yet its items are found only once it is chosen: remember the tap, so its item's
        // buttons show then, at the first tap (Step 9 part 2).
        if (canItems) { pointerOn.current = e.target; setActiveItem(itemAt(e.target)); }
        editing.onSelect(sectionKey);
      }}
      // @container: on a narrow section (under 448 px, any phone) the toolbar drops its name to fit (WCAG 1.4.10).
      className={`group/frame @container relative scroll-mt-2 outline-offset-[-2px] data-[dragging]:opacity-50 ${selected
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
        {editing.onReorder && count > 1 && (
          <span aria-hidden="true" data-preview-grip="" title={t('studio.sectionDrag.grip', { name: label })} onPointerDown={startDrag}
            className="flex h-9 w-6 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
            <GripVertical className="h-4 w-4" />
          </span>
        )}
        <span className="max-w-[8rem] truncate px-2 text-xs font-semibold @max-md:hidden" aria-hidden="true">{label}</span>
        <button type="button" className={toolBtn} onClick={(e) => editing.onEdit(sectionKey, e.currentTarget)}
          aria-label={t('studio.previewEdit.edit', { name: label })} title={t('studio.previewEdit.edit', { name: label })}>
          <PenLine className="h-4 w-4" aria-hidden="true" />
        </button>
        {canWords && <WordsMenu name={t('studio.wordsMenu.button', { name: label })} build={buildWords} className={toolBtn} />}
        {editing.onSettingChange && panelFields.length > 0 && (
          <SectionSettings name={label} fields={panelFields} values={data} sheet={editing.settingsSheet} beside={editing.settingsBeside} className={toolBtn}
            open={sectionPanel.open} focusKey={sectionPanel.focus} idBase={settingsIdBase}
            onOpenChange={(open) => setSectionPanel({ open, focus: open ? sectionPanel.focus : null })}
            onOpen={() => editing.onSelect(sectionKey)}
            onChange={(k, v) => { editing.onSelect(sectionKey); editing.onSettingChange?.(k, v); }} />
        )}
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
      {/* The published section, watched for redraws (display: contents keeps its layout). */}
      <div ref={contentRef} data-preview-content="" className="contents">{children}</div>
      {editing.onReorder && <p role="status" data-drag-note="" className="sr-only">{dragNote}</p>}
      {showItems && <InlineItemControls items={items} count={listItems.length} active={activeItem} onAction={onItem} words={itemWords} onGrip={editing.itemDrag ? startItemGrip : undefined} settings={itemSettingsPanel} />}
      {showItems && addAt && listField && (
        <button type="button" data-item-add=""
          onClick={(e) => { e.stopPropagation(); onItem(listItems.length, 'add'); }}
          className="absolute z-20 inline-flex min-h-9 -translate-x-1/2 items-center gap-1.5 rounded-full border border-primary/40 bg-card px-3 font-sans text-xs font-semibold text-primary shadow-lg hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          style={{ left: addAt.left, top: addAt.top }}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {addItemLabel(sectionKey, (localFields?.find((f) => f.key === listField.key) ?? { key: listField.key, label: listField.label }) as never, t as never)}
        </button>
      )}
      {canItems && <p role="status" className="sr-only">{itemNote}</p>}
      {showPhotos && <InlinePhotoControls photos={photos} onSave={savePhoto} onStart={() => editing.onSelect(sectionKey)} />}
      {typing && frameRef.current && editing.onFieldChange && (
        <InlineTextEditor
          frame={frameRef.current}
          target={typing.target}
          field={typing.field}
          value={typing.value}
          onChange={(v) => { typedRef.current = v; editing.onFieldChange!(typing.field.field,
            typing.field.index === undefined ? v : slotValue(typing.field, data ?? {}, v)); }}
          onRevert={editing.onFieldRevert ? (v) => { typedRef.current = v; editing.onFieldRevert!(typing.field.field,
            typing.field.index === undefined ? v : slotValue(typing.field, data ?? {}, v)); } : undefined}
          onClose={() => {
            // A box opened from an "Add …" chip gives focus back to the chips (or the tools).
            if (typing.fresh || typing.fromMenu) refocus.current = { key: typing.field.field, kind: 'word', anchor: null, expect: typing.fresh ? typedRef.current : undefined, at: Date.now(), menu: typing.fromMenu };
            typedRef.current = undefined;
            setTyping(null);
          }}
          fresh={typing.fresh}
        />
      )}
      {(missing.length > 0 || detailChips.length > 0) && (
        <div role="presentation" onClick={(e) => e.stopPropagation()} data-add-chips="" className="relative z-20 flex flex-wrap gap-1.5 px-2 pb-2 pt-1 font-sans">
          {missing.length > 0 && (
            <div role="group" aria-label={t('studio.addWords.group', { name: label })} data-add-words="" className="contents">
              {missing.map((f) => (
                <button key={f.key} type="button" data-add-word={f.key} onClick={(e) => startAdd(f, e.currentTarget)} className={chipClass}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('studio.addWords.chip', { field: labelOf(f.key) })}
                </button>
              ))}
            </div>
          )}
          {detailChips.length > 0 && (
            <div role="group" aria-label={t('studio.inlineDetail.group', { name: label })} data-add-details="" className="contents">
              {detailChips.map((d) => (
                <button key={d.key} type="button" data-add-detail={d.key} onClick={(e) => openDetail(d.key, e.currentTarget)} className={chipClass}>
                  {d.value ? <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  {t(d.value ? 'studio.inlineDetail.change' : 'studio.inlineDetail.add', { field: labelOf(d.key) })}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {detail && frameRef.current && editing.onDetailChange && (
        <InlineDetailEditor
          frame={frameRef.current}
          anchor={detail.anchor}
          field={detail.field}
          label={labelOf(detail.field.key)}
          onSave={(v) => {
            savedDetail.current = v;
            editing.onDetailChange!(detail.field.key, v);
            setDetailNote(t(v ? 'studio.inlineDetail.saved' : 'studio.inlineDetail.removed', { field: labelOf(detail.field.key) }));
          }}
          onClose={closeDetail}
        />
      )}
      {canDetails && (
        <>
          <span id={detailHintId} hidden>{t('studio.inlineDetail.linkHint')}</span>
          <p role="status" className="sr-only">{detailNote}</p>
        </>
      )}
      {editing.addWords && <p role="status" className="sr-only">{addNote}</p>}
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
