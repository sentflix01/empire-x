'use client'
import React, { useState, useRef, useEffect } from "react";
import { MoreHorizontal, User, Store, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import '@/lib/english/postMenu';

interface PostCardMenuProps {
  currentView: string;
  onSelect: (view: string) => void;
  /** Shown to the post's author. */
  onEdit?: () => void;
  /** Shown to the post's author and to admins. */
  onDelete?: () => void;
}

/**
 * The "..." menu on a feed post: Edit / Delete for the author (Delete also for
 * admins), then the personal / business view switch for everyone.
 */
export default function PostCardMenu({ currentView, onSelect, onEdit, onDelete }: PostCardMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // The card clips overflow, so the menu is positioned against the viewport.
  const [position, setPosition] = useState<React.CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const toggle = () => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuHeight = (onEdit ? 44 : 0) + (onDelete ? 44 : 0) + 120;
      const fitsBelow = rect.bottom + 4 + menuHeight <= window.innerHeight;
      setPosition({
        position: "fixed",
        right: Math.max(8, window.innerWidth - rect.right),
        ...(fitsBelow ? { top: rect.bottom + 4 } : { bottom: window.innerHeight - rect.top + 4 }),
      });
    }
    setOpen(o => !o);
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus(); } };
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  const run = (action: () => void) => { setOpen(false); action(); };
  const hasOwnerActions = Boolean(onEdit || onDelete);
  // Without Edit/Delete this menu only switches the card between the author's
  // personal and business view, so it must not be announced as "Post options"
  // (the post's real actions live in the "More options for this post" menu).
  const menuLabel = hasOwnerActions ? t('postCardMenu.options') : t('postCardMenu.switchView');

  return (
    <div className="relative" ref={ref}>
      <button
        ref={buttonRef}
        onClick={toggle}
        className="p-1.5 rounded-full hover:bg-secondary transition-colors relative"
        aria-label={menuLabel}
        title={menuLabel}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreHorizontal className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        <span className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ${currentView === "personal" ? "bg-primary" : "bg-primary"}`} />
      </button>

      {open && (
        <div role="menu" aria-label={menuLabel} style={position} className="bg-card rounded-xl shadow-lg border border-border/50 z-50 w-48 overflow-hidden">
          {onEdit && (
            <button role="menuitem" onClick={() => run(onEdit)} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors">
              <Pencil className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
              {t('postMenu.edit')}
            </button>
          )}
          {onDelete && (
            <button role="menuitem" onClick={() => run(onDelete)} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              {t('postMenu.delete')}
            </button>
          )}
          {hasOwnerActions && <div className="border-t border-border/50" role="separator" />}
          <button
            role="menuitemradio"
            aria-checked={currentView === "personal"}
            onClick={() => run(() => onSelect("personal"))}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors ${
              currentView === "personal" ? "bg-primary-subtle text-primary font-medium" : "hover:bg-secondary text-foreground"
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-primary-subtle flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="text-left">
              <p>{t('postCardMenu.personal')}</p>
              {currentView === "personal" && <span className="text-xs text-primary">{t('common.active')}</span>}
            </div>
          </button>
          <div className="border-t border-border/30" />
          <button
            role="menuitemradio"
            aria-checked={currentView === "business"}
            onClick={() => run(() => onSelect("business"))}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors ${
              currentView === "business" ? "bg-primary-subtle text-primary font-medium" : "hover:bg-secondary text-foreground"
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-primary-subtle flex items-center justify-center shrink-0">
              <Store className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="text-left">
              <p>{t('postCardMenu.business')}</p>
              {currentView === "business" && <span className="text-xs text-primary">{t('common.active')}</span>}
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
