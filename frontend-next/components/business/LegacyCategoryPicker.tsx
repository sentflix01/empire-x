'use client';
import React from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/businessForm';
import { GroupLabel } from '@/components/ui/label';
import TemplateCard from '@/components/profile/TemplateCard';
import { BUSINESS_CATEGORIES } from '@/lib/businessTemplates';

interface Props {
  category: string;
  template: string;
  onChange: (next: { category: string; template: string }) => void;
}

/**
 * The older 9-category grid and its templates, shown on Create/Edit Business
 * only while the `business_type_picker` flag is off (DECISIONS 2026-11-25),
 * so the new picker can be switched off without a deploy.
 */
export default function LegacyCategoryPicker({ category, template, onChange }: Props) {
  const { t } = useTranslation();
  const selected = BUSINESS_CATEGORIES.find((c) => c.value === category);
  return (
    <>
      <div data-testid="legacy-category-field">
        <GroupLabel id="legacy-category-label">{t('businessForm.legacyCategory')}</GroupLabel>
        <div role="group" aria-labelledby="legacy-category-label" className="grid grid-cols-2 gap-2 mt-2 max-h-48 overflow-y-auto">
          {BUSINESS_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button key={cat.value} type="button" aria-pressed={category === cat.value} onClick={() => onChange({ category: cat.value, template: String(cat.templates[0].id) })} className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all ${category === cat.value ? 'border-primary bg-primary-subtle' : 'border-border hover:border-primary/30'}`}>
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: cat.color + '20' }}>
                  <Icon className="w-3.5 h-3.5" style={{ color: cat.color }} />
                </div>
                <span className="text-xs font-medium">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {selected && (
        <div>
          <GroupLabel id="legacy-template-label">{t('businessForm.legacyTemplate')}</GroupLabel>
          <div role="group" aria-labelledby="legacy-template-label" className="space-y-2 mt-2">
            {selected.templates.map((tpl) => (
              <TemplateCard
                key={tpl.id}
                template={tpl}
                selected={template === String(tpl.id)}
                onSelect={() => onChange({ category, template: String(tpl.id) })}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
