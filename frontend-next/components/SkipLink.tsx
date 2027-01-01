'use client';
/** The first stop of the Tab key on every page: jumps past the menus to the page's own content (WCAG 2.4.1). */
import { useTranslation } from 'react-i18next';

export default function SkipLink() {
  const { t } = useTranslation();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-skip focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
    >
      {t('shell.skipToContent')}
    </a>
  );
}
