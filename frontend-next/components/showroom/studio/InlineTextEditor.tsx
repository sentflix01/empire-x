'use client';
/**
 * The typing box for "type on the page" in Studio's Live preview
 * (DECISIONS 2026-12-18, flag studio_inline_text). It sits exactly over the
 * text it changes, in the same lettering, size and colour, and the text
 * underneath is hidden while it is open, so it feels like typing on the page.
 *
 * Every change goes straight to the same field as the form (the preview and
 * the form update as you type, and Undo works as in the form). Enter (Ctrl+
 * Enter for several lines) or a click elsewhere keeps it; Esc puts the text
 * back as it was.
 */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import type { InlineField } from '@/lib/inlineTextFields';

interface Props {
  /** The section frame the box is placed in (position: relative). */
  frame: HTMLElement;
  /** The element on the page that shows the text. */
  target: HTMLElement;
  field: InlineField;
  value: string;
  onChange: (value: string) => void;
  /**
   * Esc after typing: put the original words back without a new Undo step.
   * Left out, Esc sends the original words through onChange.
   */
  onRevert?: (value: string) => void;
  onClose: () => void;
  /**
   * Words that were empty ("Add …", Step 5): the box starts empty with the
   * field's name as a hint, and Esc, or closing it still empty, leaves the
   * field empty with no Undo step (onRevert with '').
   */
  fresh?: boolean;
}

const COPIED = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textTransform', 'textAlign', 'color',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;

function placeOf(frame: HTMLElement, target: HTMLElement) {
  const f = frame.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  return { left: r.left - f.left, top: r.top - f.top, width: Math.max(r.width, 48), height: r.height };
}

export default function InlineTextEditor({ frame, target, field, value, onChange, onRevert, onClose, fresh = false }: Props) {
  const { t } = useTranslation();
  const hintId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const original = useRef(value);
  const closed = useRef(false);
  const [text, setText] = useState(value);
  // The page's own look, read before the text underneath is hidden.
  const [look] = useState<React.CSSProperties>(() => {
    const cs = window.getComputedStyle(target);
    const out: Record<string, string> = {};
    for (const k of COPIED) out[k] = cs[k];
    return out as React.CSSProperties;
  });
  const [place, setPlace] = useState(() => placeOf(frame, target));

  // Hide the text underneath while typing; follow it as it grows or moves.
  useLayoutEffect(() => {
    target.setAttribute('data-inline-editing', '');
    const update = () => { if (target.isConnected) setPlace(placeOf(frame, target)); };
    const ro = new ResizeObserver(update);
    ro.observe(target);
    ro.observe(frame);
    return () => { ro.disconnect(); target.removeAttribute('data-inline-editing'); };
  }, [frame, target]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.select();
  }, []);

  // Tall enough for every line typed, never shorter than the text it covers.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(place.height, el.scrollHeight)}px`;
  }, [text, place.height, place.width]);

  const close = () => {
    if (closed.current) return;
    closed.current = true;
    // Nothing typed into words that were empty: they stay empty.
    if (fresh && !text.trim()) (onRevert ?? onChange)('');
    onClose();
  };
  const change = (v: string) => { setText(v); onChange(v); };

  return (
    <>
      <textarea
        ref={ref}
        value={text}
        maxLength={field.maxLength}
        rows={1}
        spellCheck
        placeholder={fresh ? field.label : undefined}
        aria-label={t('studio.inlineEdit.label', { field: field.label })}
        aria-describedby={hintId}
        data-testid="inline-text-editor"
        data-field={field.key}
        onChange={(e) => change(field.multiline ? e.target.value : e.target.value.replace(/[\r\n]+/g, ' '))}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (fresh) { setText(''); (onRevert ?? onChange)(''); closed.current = true; onClose(); return; }
            if (text !== original.current) (onRevert ?? onChange)(original.current);
            close();
          } else if (e.key === 'Enter' && (!field.multiline || e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            close();
          }
        }}
        onBlur={close}
        onClick={(e) => e.stopPropagation()}
        className="absolute z-30 m-0 block resize-none overflow-hidden rounded-sm border-0 bg-transparent outline-2 outline-offset-2 outline-solid outline-primary placeholder:text-current placeholder:opacity-60"
        style={{ ...look, left: place.left, top: place.top, width: place.width, caretColor: look.color as string, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}
      />
      <span
        id={hintId}
        className="pointer-events-none absolute z-30 whitespace-nowrap rounded-full bg-inverse px-2 py-0.5 font-sans text-xs font-medium text-inverse-foreground shadow"
        style={{ left: place.left, top: place.top >= 30 ? place.top - 28 : place.top + place.height + 8 }}
      >
        {field.multiline ? t('studio.inlineEdit.hintMulti') : t('studio.inlineEdit.hint')}
      </span>
    </>
  );
}
