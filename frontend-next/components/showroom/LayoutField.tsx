'use client';
import React from 'react';
import { GalleryHorizontal, LayoutGrid, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import StyleChoices from '@/components/showroom/StyleChoices';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { baseKey } from '@/lib/sectionCopies';
import { SECTION_LAYOUTS, hasLayoutChoice } from '@/lib/sectionLayout';
import { styleKey } from '@/lib/sectionBackground';

const ICONS = { grid: LayoutGrid, list: List, slides: GalleryHorizontal } as const;

/** "Layout" of a section's cards in Studio: grid and list for everyone, slides with Premium. */
function LayoutField({ secKey, look, onChange }: { secKey: string; look: unknown; onChange: (key: string, value: unknown) => void }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('section-layouts', true);
  if (!on || !hasLayoutChoice(baseKey(secKey))) return null;
  return (
    <StyleChoices id={`layout-${secKey}`} title={t('builder.layout.title')} value={SECTION_LAYOUTS.find((k) => k === look) ?? ''}
      onChoose={(v) => onChange(styleKey(secKey, 'look'), v)}
      choices={[{ value: '', label: t('builder.layout.auto') }, ...SECTION_LAYOUTS.map((k) => {
        const Icon = ICONS[k];
        return { value: k, label: t(`builder.layout.${k}`), premium: k === 'slides', icon: <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> };
      })]} />
  );
}

/** Redrawn only when its own value changes, as the section's fields are. */
export default React.memo(LayoutField);
