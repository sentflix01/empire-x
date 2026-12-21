'use client';
import React, { useEffect, useState } from 'react';
import { Loader2, Store } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BUSINESS_CATEGORIES } from '@/lib/businessTemplates';
import { useTranslation } from 'react-i18next';
import '@/lib/english/productForm';
import '@/lib/english/studio';
import { VisibilityFieldset, type BusinessVisibility } from '@/components/business/VisibilityChoice';

export interface BusinessChoice { id: string; business_name: string }

export interface NewBusiness {
  business_name: string;
  business_category: string;
  visibility: BusinessVisibility;
}

interface Props {
  open: boolean;
  /** "create" when the owner has no Business profile; "choose" when they have several. */
  mode: 'create' | 'choose';
  businesses: BusinessChoice[];
  /** Prefill from the site: the hero's business name and the matching category. */
  defaultName: string;
  defaultCategory: string;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (business: NewBusiness) => void;
  onChoose: (businessId: string) => void;
}

/**
 * The step before a website's first publish: every live site belongs to a
 * Business profile (plans, orders and payments attach to it). Instead of
 * sending the owner away from Studio, it is created or chosen here and the
 * publish continues.
 */
export default function PublishBusinessDialog({ open, mode, businesses, defaultName, defaultCategory, busy, onOpenChange, onCreate, onChoose }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState(defaultName);
  const [category, setCategory] = useState(defaultCategory);
  const [visibility, setVisibility] = useState<BusinessVisibility>('public');
  const [chosen, setChosen] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setCategory(defaultCategory);
    setVisibility('public');
    setChosen(businesses[0]?.id ?? '');
  }, [open, defaultName, defaultCategory, businesses]);

  const canCreate = name.trim().length > 0 && Boolean(category);

  return (
    <Dialog open={open} onOpenChange={(next: boolean) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Store className="h-5 w-5 text-primary" aria-hidden="true" />
            {mode === 'create' ? t('studio.publishDlg.createTitle') : t('studio.publishDlg.chooseTitle')}
          </DialogTitle>
          <DialogDescription>
            {mode === 'create'
              ? t('studio.publishDlg.createText')
              : t('studio.publishDlg.chooseText')}
          </DialogDescription>
        </DialogHeader>

        {mode === 'create' ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="publish-business-name" className="mb-1.5 block text-sm font-medium text-foreground">{t('studio.publishDlg.nameLabel')}</label>
              <input
                id="publish-business-name"
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 120))}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder={t('studio.publishDlg.namePlaceholder')}
              />
            </div>
            <div>
              <label htmlFor="publish-business-category" className="mb-1.5 block text-sm font-medium text-foreground">{t('productForm.category')}</label>
              <select
                id="publish-business-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">{t('studio.publishDlg.chooseCategory')}</option>
                {BUSINESS_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <VisibilityFieldset value={visibility} onChange={setVisibility} disabled={busy} />
            <p className="text-xs text-muted-foreground">{t('studio.publishDlg.later')}</p>
          </div>
        ) : (
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('studio.publishDlg.businessProfile')}</legend>
            {businesses.map((b) => (
              <label key={b.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${chosen === b.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary'}`}>
                <input type="radio" name="publish-business" value={b.id} checked={chosen === b.id} onChange={() => setChosen(b.id)} />
                <span className="font-medium text-foreground">{b.business_name}</span>
              </label>
            ))}
          </fieldset>
        )}

        <DialogFooter className="gap-2">
          <button type="button" onClick={() => onOpenChange(false)} disabled={busy} className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-50">
            {t('studio.publishDlg.notNow')}
          </button>
          <button
            type="button"
            disabled={busy || (mode === 'create' ? !canCreate : !chosen)}
            onClick={() => (mode === 'create'
              ? onCreate({ business_name: name.trim(), business_category: category, visibility })
              : onChoose(chosen))}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'create' ? t('studio.publishDlg.createAndPublish') : t('studio.publish')}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
