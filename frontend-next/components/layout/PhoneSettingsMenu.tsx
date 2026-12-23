'use client';
/**
 * Settings on phones: the button in the More menu's footer, beside Log out,
 * and the menu it opens (owner request 23 Dec 2026; from 27 Nov it was on the
 * bottom bar). The one Settings entry point on phones.
 *
 * Contents match the desktop sidebar's settings popup: Language (opens the
 * language picker), Theme, and
 * for signed-in users Account Settings, Analytics and (admins) Admin Panel.
 * /settings itself redirects to /account, so Account Settings is the full page.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useTranslation } from 'react-i18next';
import { BarChart3, Languages, Lock, Moon, Settings, ShieldAlert, Sun } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const ROW = 'flex w-full items-center gap-2.5 px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none';
const VALUE = 'rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground';

export default function PhoneSettingsMenu({
  signedIn,
  isAdmin,
  showAnalytics,
  active,
  mounted,
  language,
  onLanguage,
  onNavigate,
}: {
  signedIn: boolean;
  isAdmin: boolean;
  /** False for someone without a business (My business, DECISIONS 2026-12-23). */
  showAnalytics: boolean;
  /** The current page is one of the menu's pages. */
  active: boolean;
  /** Client-rendered, so the theme is known. */
  mounted: boolean;
  /** Short form of the current language (አማ, OM, EN). */
  language: string;
  /** Settings → Language: opens the language picker (the menu closes first). */
  onLanguage: () => void;
  /** A link was chosen: the More menu closes too. */
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const dark = mounted && theme === 'dark';
  const close = () => setOpen(false);
  const leave = () => { close(); onNavigate(); };

  return (
    // Modal: focus stays in the menu and the page behind is inert, as in a
    // bottom sheet; aria-modal also hides the floating launchers (globals.css).
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground ${open ? 'bg-secondary text-foreground' : active ? 'text-primary' : 'text-muted-foreground'}`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>{t('nav.settings')}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={10}
        collisionPadding={12}
        aria-label={String(t('nav.settings'))}
        aria-modal="true"
        // Inline: PopoverContent's own z-overlay class wins over z-drawer, which put the menu behind the More menu.
        style={{ zIndex: 'var(--z-index-drawer)' }}
        className="w-64 overflow-hidden rounded-2xl bg-card p-0 shadow-2xl"
      >
        <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('nav.settings')}</p>

        <button type="button" onClick={() => { close(); onLanguage(); }} className={`${ROW} justify-between`}>
          <span className="flex items-center gap-2.5"><Languages className="h-4 w-4 shrink-0" />{t('shell.language')}</span>
          <span className={VALUE}>{language}</span>
        </button>

        <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={`${ROW} justify-between`}>
          <span className="flex items-center gap-2.5">
            {dark ? <Sun className="h-4 w-4 shrink-0 text-primary" /> : <Moon className="h-4 w-4 shrink-0" />}{t('shell.theme')}
          </span>
          <span className={VALUE}>{mounted ? (dark ? t('shell.dark') : t('shell.light')) : '…'}</span>
        </button>

        {signedIn && (
          <>
            <div className="mx-3 my-1 border-t border-border/40" />
            <Link href="/account" onClick={leave} className={ROW}><Lock className="h-4 w-4 shrink-0" />{t('shell.accountSettings')}</Link>
            {showAnalytics && <Link href="/analytics" onClick={leave} className={ROW}><BarChart3 className="h-4 w-4 shrink-0" />{t('common.analytics')}</Link>}
            {isAdmin && <Link href="/admin" onClick={leave} className={ROW}><ShieldAlert className="h-4 w-4 shrink-0" />{t('common.adminPanel')}</Link>}
          </>
        )}
        <div className="h-1" />
      </PopoverContent>
    </Popover>
  );
}
