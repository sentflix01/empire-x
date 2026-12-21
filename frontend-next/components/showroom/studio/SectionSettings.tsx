'use client';

/**
 * "Settings" in a section's toolbar on Studio's Live preview (flag
 * studio_inline_settings, DECISIONS 2026-12-20, Step 9 part 1). It opens the
 * section's settings, the fields with nothing to click on the page (switches,
 * dates, opening hours: `lib/inlineSettings.ts`), with the form's own controls,
 * so they work and are checked as in the form. Each change shows on the page at
 * once and is an Undo step. A popover on computers and tablets; a sheet from the
 * bottom on the phone layout. Focus goes back to the button when it closes.
 * Part 2 uses the same panel for each list item's settings (`SettingsPanel`).
 * Step 10 part 2 (flag studio_page_words): the panel also holds the words the
 * page does not show (`pageWordFields` in lib/inlineSettings.ts), and the Words
 * menu can open it at one of them (`open`, `onOpenChange`, `focusId`).
 */
import React, { useId, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { FieldControl } from '@/components/showroom/BuilderForm';
import type { BuilderField } from '@/lib/builderSections';

interface PanelProps {
  /** The button's name ("Settings for …") and the panel's title ("Settings: …"). */
  name: string;
  /** The phone layout: a sheet from the bottom of the screen. */
  sheet?: boolean;
  className: string;
  /** Called when the panel opens (Studio chooses the section, so its tools stay). */
  onOpen?: () => void;
  /** Opened from outside (the Words menu): controlled when given. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The id of the field to focus when it opens, instead of the first one. */
  focusId?: string | null;
  children: React.ReactNode;
}

/** The Settings button and its panel: a popover, or a sheet on the phone layout (Step 9). */
export function SettingsPanel({ name, sheet = false, className, onOpen, open: openProp, onOpenChange, focusId, children }: PanelProps) {
  const { t } = useTranslation();
  const [openOwn, setOpenOwn] = useState(false);
  const open = openProp ?? openOwn;
  const titleId = `${useId()}-title`;
  const change = (o: boolean) => { setOpenOwn(o); onOpenChange?.(o); if (o) onOpen?.(); };
  // Opened at one field: focus it, not the panel's first control.
  const onOpenAutoFocus = (e: Event) => {
    const el = focusId ? document.getElementById(focusId) : null;
    if (!el) return;
    e.preventDefault();
    el.focus();
  };
  const button = (
    <button type="button" className={className} data-settings-button=""
      aria-label={t('studio.inlineSettings.button', { name })} title={t('studio.inlineSettings.button', { name })}>
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
    </button>
  );
  const body = <div className="space-y-3" data-testid="settings-panel">{children}</div>;

  if (sheet) {
    return (
      <Sheet open={open} onOpenChange={change}>
        <SheetTrigger asChild>{button}</SheetTrigger>
        <SheetContent side="bottom" onOpenAutoFocus={onOpenAutoFocus} onClick={(e: React.MouseEvent) => e.stopPropagation()} className="max-h-[85vh] overflow-y-auto rounded-t-2xl font-sans text-foreground">
          <SheetTitle className="pr-8 text-base font-bold">{t('studio.inlineSettings.title', { name })}</SheetTitle>
          <SheetDescription className="mb-3 text-xs text-muted-foreground">{t('studio.inlineSettings.note')}</SheetDescription>
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" role="dialog" aria-labelledby={titleId} onOpenAutoFocus={onOpenAutoFocus}
        // A click inside is the panel's own, not a click on the section or an item behind it.
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        className="max-h-[min(32rem,calc(100vh-6rem))] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto font-sans text-foreground">
        <p id={titleId} className="text-sm font-bold">{t('studio.inlineSettings.title', { name })}</p>
        <p className="mb-3 mt-0.5 text-xs text-muted-foreground">{t('studio.inlineSettings.note')}</p>
        {body}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Words typed in the panel (Step 10 part 2). The panel is fed the preview's
 * data, which Studio hands over a moment after the form's (useDeferredValue,
 * Step 7), so between quick keys the field would be given words from before
 * the last key and lose what was typed (found in Chromium on the production
 * build). While the field has focus it keeps its own words; when focus leaves,
 * it follows the data again. Undo needs a click outside, which closes the panel.
 */
export function HeldValue({ value, onChange, children }: {
  value: unknown;
  onChange: (v: unknown) => void;
  children: (value: unknown, onChange: (v: unknown) => void) => React.ReactNode;
}) {
  const [held, setHeld] = useState<{ v: unknown } | null>(null);
  const change = (v: unknown) => { setHeld((h) => (h ? { v } : h)); onChange(v); };
  return (
    <div onFocus={() => setHeld((h) => h ?? { v: value })} onBlur={() => setHeld(null)}>
      {children(held ? held.v : value, change)}
    </div>
  );
}

interface Props {
  /** The section's name, as the toolbar shows it. */
  name: string;
  fields: BuilderField[];
  values: Record<string, unknown> | undefined;
  onChange: (key: string, value: unknown) => void;
  sheet?: boolean;
  className: string;
  onOpen?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The field to focus when it opens (from the Words menu). */
  focusKey?: string | null;
  /** The ids' start: `${idBase}-${field}` (so the frame can name the field to focus). */
  idBase?: string;
}

/** A section's settings (Step 9 part 1), and its words not on the page (Step 10 part 2). */
export default function SectionSettings({ name, fields, values, onChange, sheet, className, onOpen, open, onOpenChange, focusKey, idBase }: Props) {
  const ownId = useId();
  const baseId = idBase ?? ownId;
  return (
    <SettingsPanel name={name} sheet={sheet} className={className} onOpen={onOpen} open={open} onOpenChange={onOpenChange}
      focusId={focusKey ? `${baseId}-${focusKey}` : null}>
      {fields.map((f) => (f.type === 'text' || f.type === 'textarea' ? (
        <HeldValue key={f.key} value={values?.[f.key]} onChange={(v) => onChange(f.key, v)}>
          {(v, set) => <FieldControl id={`${baseId}-${f.key}`} field={f} value={v} onChange={set} />}
        </HeldValue>
      ) : (
        <FieldControl key={f.key} id={`${baseId}-${f.key}`} field={f} value={values?.[f.key]} onChange={(v) => onChange(f.key, v)} />
      )))}
    </SettingsPanel>
  );
}
