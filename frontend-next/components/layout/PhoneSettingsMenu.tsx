'use client';
/**
 * Settings on phones (navigation_v2, owner request 27 Nov 2026): the bottom
 * bar's Settings item opens this menu, which used to sit behind a second
 * Settings button in the More drawer's footer. One Settings entry point on
 * phones; the drawer's footer keeps only Log out.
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
}) {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const highlighted = open || active;
  const dark = mounted && theme === 'dark';
  const close = () => setOpen(false);

  return (
    // Modal: focus stays in the menu and the page behind is inert, as in a
    // bottom sheet; aria-modal also hides the floating launchers (globals.css).
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={String(t('nav.settings'))}
          className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 transition-all ${highlighted ? 'text-primary' : 'text-muted-foreground'}`}
        >
          <Settings className={`h-5 w-5 ${highlighted ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium">{t('nav.settings')}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={10}
        collisionPadding={12}
        aria-label={String(t('nav.settings'))}
        aria-modal="true"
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
            <Link href="/account" onClick={close} className={ROW}><Lock className="h-4 w-4 shrink-0" />{t('shell.accountSettings')}</Link>
            {showAnalytics && <Link href="/analytics" onClick={close} className={ROW}><BarChart3 className="h-4 w-4 shrink-0" />{t('common.analytics')}</Link>}
            {isAdmin && <Link href="/admin" onClick={close} className={ROW}><ShieldAlert className="h-4 w-4 shrink-0" />{t('common.adminPanel')}</Link>}
          </>
        )}
        <div className="h-1" />
      </PopoverContent>
    </Popover>
  );
}
