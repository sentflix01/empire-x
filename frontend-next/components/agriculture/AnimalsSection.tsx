'use client';
/**
 * AnimalsSection — cattle, sheep, goats and other animals a farm sells
 * (Agriculture & Farming audit F-008; owner decision 10 Dec 2026). Builder A.
 * Each animal shows its breed, age, sex, weight and vaccinations as the owner
 * typed them. "Ask about this animal" and "Book a viewing" send an enquiry
 * with no price (flag animal_enquiries), never a shop order.
 */
import React, { useState } from 'react';
import { PawPrint } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fillForWhiteText, themeTextStyle } from '@/lib/contrast';
import ProSheet from '@/components/professional/ProSheet';
import { FarmEnquiryForm, type FarmEnquiryKind } from './FarmForms';
import { FactsLine, ValueIn } from '@/components/showroom/ValueText';
import { useTranslation } from 'react-i18next';

export interface AnimalForSale {
  name?: string; photo?: string; breed?: string; age?: string; sex?: string; weight?: string; vaccinated?: string; price?: string; desc?: string;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** The short facts line under an animal, in the order buyers compare them. */
export function animalFacts(a: AnimalForSale): string[] {
  return [str(a.breed), str(a.age), str(a.sex), str(a.weight)].filter(Boolean);
}

function AnimalButtons({ showroomId, name, businessName, themeColor, preview }: { showroomId: string | null; name: string; businessName?: string; themeColor: string; preview: boolean }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('animal-enquiries', true);
  const [open, setOpen] = useState<FarmEnquiryKind | null>(null);
  if (!on || (!showroomId && !preview)) return <span className="text-xs text-muted-foreground">{t('site.animals.contact')}</span>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen('question')} data-testid="animal-ask" aria-label={t('site.enquiry.askAbout', { name })}
          className="min-h-9 rounded-full border border-border px-4 text-xs font-semibold hover:bg-secondary">{t('site.animals.ask')}</button>
        <button type="button" onClick={() => setOpen('viewing')} data-testid="animal-viewing" aria-label={t('site.enquiry.bookViewingOf', { name })}
          className="min-h-9 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{t('site.enquiry.bookViewing')}</button>
      </div>
      {open && (
        <ProSheet title={open === 'viewing' ? t('site.animals.seeTitle', { name }) : t('site.enquiry.askAbout', { name })} subtitle={businessName} onClose={() => setOpen(null)}>
          <FarmEnquiryForm endpoint="/api/direct-orders/animal-enquiry" field="animal" name={name} kind={open} showroomId={showroomId} preview={preview}
            placeholder={t('site.animals.placeholder')} />
        </ProSheet>
      )}
    </>
  );
}

export default function AnimalsSection({ sectionIndex, title, description, animals, showroomId, businessName, themeColor, preview = false }: {
  sectionIndex: number; title: string; description?: string; animals: AnimalForSale[]; showroomId: string | null;
  businessName?: string; themeColor: string; preview?: boolean;
}) {
  const { t } = useTranslation();
  const list = animals.filter((a) => str(a.name));
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10" data-testid="animals">
      <div className="flex items-center gap-2 mb-2">
        <PawPrint className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((a, i) => {
          const name = str(a.name);
          const facts = animalFacts(a);
          return (
            <article key={i} className="overflow-hidden rounded-xl border border-border/40 bg-card">
              {str(a.photo) && <SafeImage fill={false} width={800} height={600} loading="lazy" src={str(a.photo)} alt={name} className="aspect-[4/3] w-full object-cover" />}
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold">{name}</h3>
                  {str(a.price) && <p className="biz-text shrink-0 text-sm font-semibold" style={{ ...themeTextStyle(themeColor) }}>{str(a.price)}</p>}
                </div>
                {facts.length > 0 && <p data-testid="animal-facts" className="text-xs text-muted-foreground"><FactsLine facts={facts} /></p>}
                {str(a.vaccinated) && <p data-testid="animal-vaccinated" className="text-xs"><span className="font-medium">{t('site.animals.vaccinations')}</span> <ValueIn text={str(a.vaccinated)} value={a.vaccinated} /></p>}
                {str(a.desc) && <p className="text-xs text-muted-foreground">{str(a.desc)}</p>}
                <AnimalButtons showroomId={showroomId} name={name} businessName={businessName} themeColor={themeColor} preview={preview} />
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{t('site.animals.disclaimer')}</p>
    </div>
  );
}
