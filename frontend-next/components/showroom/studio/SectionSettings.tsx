'use client';

/**
 * "Settings" in a section's toolbar on Studio's Live preview (flag
 * studio_inline_settings, DECISIONS 2026-12-20, Step 9 part 1). It opens the
 * section's settings, the fields with nothing to click on the page (switches,
 * dates, opening hours: `lib/inlineSettings.ts`), with the form's own controls,
 * so they work and are checked as in the form. Each change shows on the page at
 * once and is an Undo step. A popover on computers and tablets; a sheet from the
 * bottom on the phone layout. Focus goes back to the button when it closes.
 */
import React, { useId, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { FieldControl } from '@/components/showroom/BuilderForm';
import type { BuilderField } from '@/lib/builderSections';

interface Props {
  /** The section's name, as the toolbar shows it. */
  name: string;
  fields: BuilderField[];
  values: Record<string, unknown> | undefined;
  onChange: (key: string, value: unknown) => void;
  /** The phone layout: a sheet from the bottom of the screen. */
  sheet?: boolean;
  className: string;
}

export default function SectionSettings({ name, fields, values, onChange, sheet = false, className }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const button = (
    <button type="button" className={className} data-section-settings=""
      aria-label={t('studio.inlineSettings.button', { name })} title={t('studio.inlineSettings.button', { name })}>
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
    </button>
  );
  const body = (
    <div className="space-y-3" data-testid="section-settings">
      {fields.map((f) => (
        <FieldControl key={f.key} id={`${baseId}-${f.key}`} field={f} value={values?.[f.key]} onChange={(v) => onChange(f.key, v)} />
      ))}
    </div>
  );

  if (sheet) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{button}</SheetTrigger>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl font-sans text-foreground">
          <SheetTitle className="pr-8 text-base font-bold">{t('studio.inlineSettings.title', { name })}</SheetTitle>
          <SheetDescription className="mb-3 text-xs text-muted-foreground">{t('studio.inlineSettings.note')}</SheetDescription>
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" role="dialog" aria-labelledby={titleId}
        className="max-h-[min(32rem,calc(100vh-6rem))] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto font-sans text-foreground">
        <p id={titleId} className="text-sm font-bold">{t('studio.inlineSettings.title', { name })}</p>
        <p className="mb-3 mt-0.5 text-xs text-muted-foreground">{t('studio.inlineSettings.note')}</p>
        {body}
      </PopoverContent>
    </Popover>
  );
}
