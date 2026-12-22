import { PanelLeftOpen, PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';

/**
 * The one-time hint above the Live preview (Step 13, DECISIONS 2026-12-21):
 * Studio starts without the form, so this says where editing happens and how
 * to get the form. It takes its own strip and never covers the page.
 */
export default function PageHint({ onShowForm, onClose }: { onShowForm: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const button = 'inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
  return (
    <div role="note" data-testid="studio-page-hint"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-primary/30 bg-primary-subtle px-3 py-2 text-primary-subtle-foreground">
      <p className="flex min-w-48 flex-1 items-center gap-2 text-sm font-medium">
        <PenLine className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t('studio.previewEdit.hint')}
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={onShowForm} className={`${button} border border-border bg-card text-foreground hover:bg-secondary`}>
          <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
          {t('studio.previewEdit.showForm')}
        </button>
        <button type="button" onClick={onClose} className={`${button} bg-primary text-primary-foreground hover:bg-primary/90`}>
          {t('studio.previewEdit.hintClose')}
        </button>
      </div>
    </div>
  );
}
