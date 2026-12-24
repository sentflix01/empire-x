'use client';
/**
 * The box for a contact detail or link on Studio's Live preview (flag
 * studio_inline_details, DECISIONS 2026-12-18, Step 5 part 2). A small
 * labelled field with the right keyboard (phone, email, web address) and the
 * form's own checks: a wrong value keeps the box open with a message saying
 * what is wrong. "https://" is added to a bare link. Enter or Save keeps it,
 * Esc or Cancel leaves it as it was; an empty value removes it.
 */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { checkField, normaliseUrl } from '@/lib/builderFieldRules';
import type { DetailField } from '@/lib/inlineDetails';

interface Props {
  /** The section frame the box is placed in (position: relative). */
  frame: HTMLElement;
  /** What it was opened from (the link on the page, or a chip): placed under it, focus goes back to it. */
  anchor: HTMLElement;
  field: DetailField;
  /** The field's label in the current language. */
  label: string;
  onSave: (value: string) => void;
  onClose: (saved: boolean) => void;
}

const WIDTH = 320;

export default function InlineDetailEditor({ frame, anchor, field, label, onSave, onClose }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(field.value);
  const [error, setError] = useState<string | null>(null);
  const [place, setPlace] = useState({ left: 8, top: 8, width: WIDTH });
  const done = useRef(false);

  useLayoutEffect(() => {
    const f = frame.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const width = Math.min(WIDTH, f.width - 16);
    const left = Math.max(8, Math.min(a.left - f.left, f.width - width - 8));
    setPlace({ left, top: a.bottom - f.top + 8, width });
  }, [frame, anchor]);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
    box.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  const finish = (saved: boolean) => {
    if (done.current) return;
    done.current = true;
    onClose(saved);
  };

  const save = () => {
    const raw = field.rule.kind === 'url' ? normaliseUrl(value) : value.trim();
    const problem = checkField(field.rule, raw);
    if (problem) {
      setValue(raw);
      setError(problem);
      input.current?.focus();
      return;
    }
    if (raw !== field.value) onSave(raw);
    finish(raw !== field.value);
  };

  // A press outside the box leaves it as it was (like Cancel).
  useEffect(() => {
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) finish(false); };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  });

  const errorId = `${id}-error`;
  return (
    // A dialog handles Escape and keeps Tab inside (WAI-ARIA APG dialog pattern).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-label`}
      data-testid="inline-detail-editor"
      data-field={field.key}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); return; }
        // Tab stays in the box (WAI-ARIA dialog pattern); Esc, Cancel or Save leave it.
        if (e.key === 'Tab' && box.current) {
          const stops = Array.from(box.current.querySelectorAll<HTMLElement>('input, button'));
          const first = stops[0]; const last = stops[stops.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
      }}
      className="absolute z-30 rounded-xl border border-border bg-card p-3 font-sans text-foreground shadow-xl"
      style={{ left: place.left, top: place.top, width: place.width }}
    >
      <label id={`${id}-label`} htmlFor={`${id}-input`} className="mb-1 block text-xs font-semibold">{label}</label>
      <input
        ref={input}
        id={`${id}-input`}
        type={field.rule.inputType}
        inputMode={field.rule.inputMode}
        autoComplete={field.rule.autoComplete}
        maxLength={field.rule.maxLength}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => { setValue(e.target.value); if (error) setError(null); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
        className={`h-11 w-full rounded-lg border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 sm:text-sm ${error ? 'border-destructive focus:ring-destructive/40' : 'border-border focus:ring-primary/40'}`}
      />
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-destructive">{error}</p>}
      {!error && field.value && <p className="mt-1.5 text-xs text-muted-foreground">{t('studio.inlineDetail.emptyRemoves')}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => finish(false)}
          className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {t('common.cancel')}
        </button>
        <button type="button" onClick={save}
          className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:brightness-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          {t('studio.inlineDetail.save')}
        </button>
      </div>
    </div>
  );
}
