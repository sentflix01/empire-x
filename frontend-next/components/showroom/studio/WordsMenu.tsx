'use client';
/**
 * The "Words" menu of Studio's Live preview (flag studio_words_menu,
 * DECISIONS 2026-12-19, Step 6): a button that opens a menu of a section's
 * (or a list entry's) words and links, for keyboard and screen-reader users.
 * Each entry does what a click or chip on the page does. Radix DropdownMenu
 * gives the WAI-ARIA menu button keys (Enter, Space or ArrowDown opens it;
 * arrows, Home and End move; Esc closes back to the button).
 */
import React, { useRef, useState } from 'react';
import { Type } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export interface WordsEntry {
  key: string;
  /** The field's name ("Business name", "Add One line about you"). */
  label: string;
  /** Its words now, shown under the name. */
  value: string;
  /** Said instead of the words (such as "opens the form"). */
  hint?: string;
  /** Opens the box; `button` is the menu's button (focus comes back to it). */
  act: (button: HTMLElement) => void;
}

interface Props {
  /** The button's name ("Words and links in Top of your page", "Words in Linen shirt"). */
  name: string;
  /** Builds the entries when the menu opens, from what the page shows then. */
  build: () => WordsEntry[];
  className: string;
  /** Icon size class. */
  iconClass?: string;
}

export default function WordsMenu({ name, build, className, iconClass = 'h-4 w-4' }: Props) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<WordsEntry[]>([]);
  const button = useRef<HTMLButtonElement>(null);
  /** The entry chosen: its box opens once the menu has closed. */
  const picked = useRef<WordsEntry | null>(null);
  return (
    <DropdownMenu modal={false} onOpenChange={(open) => { if (open) { picked.current = null; setEntries(build()); } }}>
      <DropdownMenuTrigger asChild>
        <button ref={button} type="button" className={className} data-words-menu="" aria-label={name} title={name}>
          <Type className={iconClass} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="max-h-[min(24rem,70vh)] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto font-sans"
        // A box opened from the menu takes the focus; otherwise it goes back to the button.
        // The box opens only here, once the menu has finished closing and moving focus:
        // opened earlier, a quick Enter right after the menu opened lost the box's focus
        // to the closing menu and the box closed again (found by the Step 7 browser test).
        onCloseAutoFocus={(e: Event) => {
          const entry = picked.current;
          const b = button.current;
          if (!entry) return;
          e.preventDefault();
          picked.current = null;
          if (b) requestAnimationFrame(() => entry.act(b));
        }}>
        {entries.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">{t('studio.wordsMenu.none')}</p>}
        {entries.map((w) => (
          <DropdownMenuItem key={w.key} data-words-item={w.key} className="min-h-11 flex-col items-start gap-0"
            onSelect={() => { picked.current = w; }}>
            <span className="text-sm font-medium">{w.label}</span>
            {(w.value || w.hint) && <>{' '}<span className="w-full truncate text-xs text-muted-foreground">{w.hint ?? w.value}</span></>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
