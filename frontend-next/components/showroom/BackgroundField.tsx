'use client';
import React from 'react';
import { ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PhotoField from '@/components/showroom/PhotoField';
import StyleChoices from '@/components/showroom/StyleChoices';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { baseKey } from '@/lib/sectionCopies';
import { BACKGROUND_CLASS, SECTION_BACKGROUNDS, hasBackgroundChoice, styleKey } from '@/lib/sectionBackground';

/** "Background" of a section in Studio: named looks for everyone, a photo with Premium. */
function BackgroundField({ secKey, bg, photo, onChange }: { secKey: string; bg: unknown; photo: unknown; onChange: (key: string, value: unknown) => void }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('section-backgrounds', true);
  if (!on || !hasBackgroundChoice(baseKey(secKey))) return null;
  const chosen = SECTION_BACKGROUNDS.find((k) => k === bg) ?? '';
  return (
    <StyleChoices id={`background-${secKey}`} title={t('builder.background.title')} value={chosen} onChoose={(v) => onChange(styleKey(secKey, 'bg'), v)}
      choices={[{ value: '', label: t('builder.background.auto') }, ...SECTION_BACKGROUNDS.map((kind) => ({
        value: kind, label: t(`builder.background.${kind}`), premium: kind === 'photo',
        icon: kind === 'photo' ? <ImageIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          : <span className={`h-4 w-4 rounded-full border border-border ${BACKGROUND_CLASS[kind]}`} aria-hidden="true" />,
      }))]}>
      {chosen === 'photo' && (
        <div className="mt-2 space-y-1.5">
          <PhotoField id={`builder-${secKey}-bgPhoto`} label={t('builder.background.photoLabel')} value={typeof photo === 'string' ? photo : ''} onChange={(url) => onChange(styleKey(secKey, 'bgPhoto'), url)} />
          <p className="text-[11px] text-muted-foreground">{t('builder.background.photoHint')}</p>
        </div>
      )}
    </StyleChoices>
  );
}

/** Redrawn only when its own two values change, as the section's fields are. */
export default React.memo(BackgroundField);
