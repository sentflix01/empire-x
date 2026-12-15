'use client';
/**
 * The reaction button on posts, comments and replies (owner, 17 Nov 2026):
 * hovering it with a mouse, or clicking/tapping it, pops the emoji row up;
 * the person picks one. Picking their current reaction again removes it.
 * The row is the shared ReactionPicker (quick row plus "+" for every emoji).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import ReactionPicker from '@/components/feed/ReactionPicker';
import type { Reaction } from '@/lib/socialApi';

const HOVER_OPEN_MS = 350;
const HOVER_CLOSE_MS = 300;

/** True on devices with a real hover pointer (mouse, trackpad); touch screens open on tap only. */
function canHover(): boolean {
  try { return window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch { return false; }
}

export interface ReactButtonProps {
  current: Reaction | null;
  /** The chosen reaction, or null to remove mine. */
  onPick: (reaction: Reaction | null) => void;
  /** Accessible name, e.g. "React to Mewacho's post". */
  label: string;
  size?: 'post' | 'comment';
  /** Comments show their reaction count inside the button. */
  count?: number;
}

export default function ReactButton({ current, onPick, label, size = 'post', count }: ReactButtonProps) {
  const [open, setOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const viaKeyboard = useRef(false);

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null; closeTimer.current = null;
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const hoverIn = () => {
    if (!canHover()) return;
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
    if (!open && !openTimer.current) openTimer.current = setTimeout(() => { openTimer.current = null; setOpen(true); }, HOVER_OPEN_MS);
  };
  const hoverOut = () => {
    if (!canHover()) return;
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
    if (open && !closeTimer.current) closeTimer.current = setTimeout(() => { closeTimer.current = null; setOpen(false); }, HOVER_CLOSE_MS);
  };

  const pick = (r: Reaction | null) => {
    clearTimers();
    setOpen(false);
    onPick(r);
  };

  const small = size === 'comment';
  return (
    <Popover open={open} onOpenChange={(next) => { clearTimers(); setOpen(next); }}>
      <PopoverAnchor asChild>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => { clearTimers(); setOpen((v) => !v); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') viaKeyboard.current = true; }}
          onMouseEnter={hoverIn}
          onMouseLeave={hoverOut}
          aria-label={current ? `${label} (your reaction: ${current})` : label}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-pressed={Boolean(current)}
          className={small
            ? `tap-target flex items-center gap-0.5 transition-colors ${current ? 'text-destructive' : 'hover:text-destructive'}`
            : `post-action-btn flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-all select-none ${current ? 'bg-destructive-subtle text-destructive' : 'text-muted-foreground hover:bg-secondary'}`}
        >
          {current && current !== '❤️'
            ? <span aria-hidden="true" className={small ? 'text-xs leading-none' : 'text-base leading-none'}>{current}</span>
            : <Heart className={`${small ? 'h-3 w-3' : 'h-4 w-4'} ${current ? 'fill-current' : ''}`} aria-hidden="true" />}
          {typeof count === 'number' && count > 0 && <span>{count}</span>}
        </button>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="start"
        role="dialog"
        aria-label="Choose a reaction"
        className="w-auto max-w-[calc(100vw-1rem)] rounded-2xl p-1"
        onMouseEnter={hoverIn}
        onMouseLeave={hoverOut}
        onOpenAutoFocus={(e: Event) => {
          // Keyboard users land on the first emoji; mouse and touch keep focus where it was.
          if (!viaKeyboard.current) e.preventDefault();
          viaKeyboard.current = false;
        }}
        onCloseAutoFocus={(e: Event) => { e.preventDefault(); buttonRef.current?.focus(); }}
      >
        <ReactionPicker current={current} onPick={(r) => pick(current === r ? null : r)} size="sm" />
        {current && (
          <button type="button" onClick={() => pick(null)} className="mt-0.5 w-full rounded-full px-3 py-1 text-xs text-muted-foreground hover:bg-secondary">
            Remove reaction
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
