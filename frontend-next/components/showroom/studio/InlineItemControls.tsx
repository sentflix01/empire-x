'use client';
/**
 * Move, copy and delete a list item on the page in Studio's Live preview
 * (Step 3, flag studio_inline_list_items, DECISIONS 2026-12-18). Each item
 * of the chosen or pointed-at section (a product, a menu item, a plan, a team
 * member, a question …) gets a small toolbar in its top-right corner: Move
 * earlier, Move later, Copy and Delete (asks first, as deleting a section and
 * a photo do). The list is saved through the same field as the form, so the
 * form, the preview and Undo follow.
 *
 * The toolbar shows on the item the pointer is on, on the item tapped, and on
 * keyboard focus. Its buttons stay in the tab order, so it works without a
 * mouse; after a move or copy the focus stays with the item that was used.
 * With flag studio_item_drag (Step 8) the toolbar starts with a grip to drag
 * the item to a new place; the grip is for pointers only (hidden from screen
 * readers), as the buttons already move it.
 */
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Copy, GripVertical, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import WordsMenu, { type WordsEntry } from '@/components/showroom/studio/WordsMenu';

export interface PlacedItem {
  index: number;
  /** What the buttons say this item is: its name, else "Products 2". */
  name: string;
  /** The item's top-right corner, inside the section frame. */
  right: number;
  top: number;
}

export type ItemAction = 'earlier' | 'later' | 'copy' | 'delete';

interface Props {
  items: PlacedItem[];
  /** How many items the list has (the last one cannot move later). */
  count: number;
  /** The item the pointer is on or that was tapped (its toolbar shows). */
  active: number | null;
  /** Delete is called only after the owner confirms. */
  onAction: (index: number, action: ItemAction) => void;
  /** The item's words for its Words menu (flag studio_words_menu, Step 6 part 3); no menu without it. */
  words?: (index: number) => WordsEntry[];
  /** A pointer pressed on the item's grip (flag studio_item_drag); no grip without it. */
  onGrip?: (index: number, e: React.PointerEvent) => void;
  /** The item's Settings button and panel (flag studio_inline_settings, Step 9 part 2); none without it. */
  settings?: (item: PlacedItem, className: string) => React.ReactNode;
}

/*
 * A touch that starts on a grip may become a drag after a short press, and the
 * drag then stops the page from scrolling under the finger. Browsers only let a
 * page do that when a non-passive touchmove listener was there when the touch
 * began, so each grip keeps one (it does nothing itself).
 */
const noop = () => {};
const blockingTouch = (el: HTMLSpanElement | null) => {
  if (!el) return;
  el.addEventListener('touchmove', noop, { passive: false });
  return () => el.removeEventListener('touchmove', noop);
};

const btn = 'flex h-8 w-8 items-center justify-center rounded-md text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30 disabled:hover:bg-transparent';

export default function InlineItemControls({ items, count, active, onAction, words, onGrip, settings }: Props) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<PlacedItem | null>(null);

  return (
    <>
      {items.map((it) => (
        // The toolbar only stops its own clicks reaching the section; its buttons do the work.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
        <div
          key={it.index}
          role="toolbar"
          aria-label={t('studio.inlineItem.toolbar', { name: it.name })}
          data-item-toolbar={it.index}
          // Clicks here are the toolbar's own, not a click on the section or the item.
          onClick={(e) => e.stopPropagation()}
          className={`absolute z-20 flex -translate-x-full items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 font-sans text-foreground shadow-lg transition-opacity
            ${active === it.index ? 'opacity-100' : 'pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100'}`}
          // A hidden toolbar takes no clicks: on a narrow grid two items' toolbars can sit in the same place,
          // and a tap on the shown one must not reach the hidden one on top of it (Step 9 part 2 check).
          // Kept inside the section on a narrow card (a 320 px screen): 32 px buttons, 2 px apart, 2 px padding, 1 px border.
          style={{ left: Math.max(it.right - 6, ((words ? 5 : 4) + (settings ? 1 : 0)) * 34 + (onGrip && count > 1 ? 26 : 0) + 4 + 4), top: it.top + 6 }}
        >
          {onGrip && count > 1 && (
            <span aria-hidden="true" data-item-grip={it.index} title={t('studio.inlineItem.grip', { name: it.name })}
              ref={blockingTouch}
              onPointerDown={(e) => onGrip(it.index, e)}
              onContextMenu={(e) => e.preventDefault()}
              className="flex h-8 w-6 cursor-grab select-none items-center [-webkit-touch-callout:none] justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground">
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          {words && <WordsMenu name={t('studio.wordsMenu.item', { name: it.name })} build={() => words(it.index)} className={btn} />}
          {settings?.(it, btn)}
          <button type="button" className={btn} data-action="earlier" disabled={it.index === 0}
            aria-label={t('studio.inlineItem.earlier', { name: it.name })} title={t('studio.inlineItem.earlier', { name: it.name })}
            onClick={() => onAction(it.index, 'earlier')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={btn} data-action="later" disabled={it.index >= count - 1}
            aria-label={t('studio.inlineItem.later', { name: it.name })} title={t('studio.inlineItem.later', { name: it.name })}
            onClick={() => onAction(it.index, 'later')}>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={btn} data-action="copy"
            aria-label={t('studio.inlineItem.copy', { name: it.name })} title={t('studio.inlineItem.copy', { name: it.name })}
            onClick={() => onAction(it.index, 'copy')}>
            <Copy className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={`${btn} hover:bg-destructive-subtle hover:text-destructive`} data-action="delete"
            aria-label={t('studio.inlineItem.remove', { name: it.name })} title={t('studio.inlineItem.remove', { name: it.name })}
            onClick={() => setRemoving(it)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title={t('studio.inlineItem.confirmTitle', { name: removing?.name ?? '' })}
        description={t('studio.inlineItem.confirmBody')}
        confirmLabel={t('studio.inlineItem.confirmAction')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => { if (removing) onAction(removing.index, 'delete'); }}
      />
    </>
  );
}
