'use client';
import React from 'react';
import { ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PhotoField from '@/components/showroom/PhotoField';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { BACKGROUND_CLASS, SECTION_BACKGROUNDS, hasBackgroundChoice, styleKey, type SectionBackgroundKind } from '@/lib/sectionBackground';

/** "Background" of a section in Studio: named looks for everyone, a photo with Premium. */
function BackgroundField({ secKey, bg, photo, onChange }: { secKey: string; bg: unknown; photo: unknown; onChange: (key: string, value: unknown) => void }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('section-backgrounds', true);
  if (!on || !hasBackgroundChoice(secKey)) return null;
  const chosen = SECTION_BACKGROUNDS.find((k) => k === bg) ?? '';
  const name = `background-${secKey}`;
  const choices: Array<'' | SectionBackgroundKind> = ['', ...SECTION_BACKGROUNDS];
  return (
    <fieldset data-testid={`background-${secKey}`} className="border-t border-border/40 pt-3">
      <legend className="float-left mb-1 w-full text-xs font-semibold text-muted-foreground">{t('builder.background.title')}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {choices.map((kind) => (
          <label key={kind || 'auto'} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-3 text-xs font-medium has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary">
            <input type="radio" name={name} value={kind} checked={chosen === kind} onChange={() => onChange(styleKey(secKey, 'bg'), kind)} className="sr-only" />
            {kind === 'photo'
              ? <ImageIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              : kind && <span className={`h-4 w-4 rounded-full border border-border ${BACKGROUND_CLASS[kind]}`} aria-hidden="true" />}
            {t(`builder.background.${kind || 'auto'}`)}{' '}
            {kind === 'photo' && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">{t('billing.tier.premium')}</span>}
          </label>
        ))}
      </div>
      {chosen === 'photo' && (
        <div className="mt-2 space-y-1.5">
          <PhotoField id={`builder-${secKey}-bgPhoto`} label={t('builder.background.photoLabel')} value={typeof photo === 'string' ? photo : ''} onChange={(url) => onChange(styleKey(secKey, 'bgPhoto'), url)} />
          <p className="text-[11px] text-muted-foreground">{t('builder.background.photoHint')}</p>
        </div>
      )}
    </fieldset>
  );
}

/** Redrawn only when its own two values change, as the section's fields are. */
export default React.memo(BackgroundField);
