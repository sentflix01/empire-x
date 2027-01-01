'use client';

/**
 * PageSuspense — <Suspense> for a page or a large part of one. Use it instead of
 * <Suspense> around anything that shows translated words.
 *
 * React hydrates what is inside a boundary after the rest of the page. By then the
 * saved language may be on, while the server's HTML is in English, so React would
 * find a mismatch and throw that HTML away. The server snapshot below tells this
 * part to start in English too; it then switches to the chosen language.
 */
import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n, { firstRenderI18n } from '@/lib/i18n';

const noChanges = () => () => {}; // useTranslation() follows later changes itself

function StartInEnglish({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(noChanges, () => i18n.language, () => firstRenderI18n.language);
  return <I18nextProvider i18n={language === i18n.language ? i18n : firstRenderI18n}>{children}</I18nextProvider>;
}

export default function PageSuspense({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return <Suspense fallback={fallback}><StartInEnglish>{children}</StartInEnglish></Suspense>;
}
