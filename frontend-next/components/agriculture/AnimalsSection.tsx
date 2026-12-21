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

export interface AnimalForSale {
  name?: string; photo?: string; breed?: string; age?: string; sex?: string; weight?: string; vaccinated?: string; price?: string; desc?: string;
}

const t = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** The short facts line under an animal, in the order buyers compare them. */
export function animalFacts(a: AnimalForSale): string[] {
  return [t(a.breed), t(a.age), t(a.sex), t(a.weight)].filter(Boolean);
}

function AnimalButtons({ showroomId, name, businessName, themeColor, preview }: { showroomId: string | null; name: string; businessName?: string; themeColor: string; preview: boolean }) {
  const on = useFeatureFlag('animal-enquiries', true);
  const [open, setOpen] = useState<FarmEnquiryKind | null>(null);
  if (!on || (!showroomId && !preview)) return <span className="text-xs text-muted-foreground">Contact us about this animal</span>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen('question')} data-testid="animal-ask" aria-label={`Ask about ${name}`}
          className="min-h-9 rounded-full border border-border px-4 text-xs font-semibold hover:bg-secondary">Ask about this animal</button>
        <button type="button" onClick={() => setOpen('viewing')} data-testid="animal-viewing" aria-label={`Book a viewing of ${name}`}
          className="min-h-9 rounded-full px-4 text-xs font-semibold text-white hover:opacity-90" style={{ backgroundColor: fillForWhiteText(themeColor) }}>Book a viewing</button>
      </div>
      {open && (
        <ProSheet title={open === 'viewing' ? `See ${name}` : `Ask about ${name}`} subtitle={businessName} onClose={() => setOpen(null)}>
          <FarmEnquiryForm endpoint="/api/direct-orders/animal-enquiry" field="animal" name={name} kind={open} showroomId={showroomId} preview={preview}
            placeholder="For example: is it good for breeding? Can you deliver to Bishoftu?" />
        </ProSheet>
      )}
    </>
  );
}

export default function AnimalsSection({ sectionIndex, title, description, animals, showroomId, businessName, themeColor, preview = false }: {
  sectionIndex: number; title: string; description?: string; animals: AnimalForSale[]; showroomId: string | null;
  businessName?: string; themeColor: string; preview?: boolean;
}) {
  const list = animals.filter((a) => t(a.name));
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10" data-testid="animals">
      <div className="flex items-center gap-2 mb-2">
        <PawPrint className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((a, i) => {
          const name = t(a.name);
          const facts = animalFacts(a);
          return (
            <article key={i} className="overflow-hidden rounded-xl border border-border/40 bg-card">
              {t(a.photo) && <SafeImage fill={false} width={800} height={600} loading="lazy" src={t(a.photo)} alt={name} className="aspect-[4/3] w-full object-cover" />}
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold">{name}</h3>
                  {t(a.price) && <p className="biz-text shrink-0 text-sm font-semibold" style={{ ...themeTextStyle(themeColor) }}>{t(a.price)}</p>}
                </div>
                {facts.length > 0 && <p data-testid="animal-facts" className="text-xs text-muted-foreground"><FactsLine facts={facts} /></p>}
                {t(a.vaccinated) && <p data-testid="animal-vaccinated" className="text-xs"><span className="font-medium">Vaccinations:</span> <ValueIn text={t(a.vaccinated)} value={a.vaccinated} /></p>}
                {t(a.desc) && <p className="text-xs text-muted-foreground">{t(a.desc)}</p>}
                <AnimalButtons showroomId={showroomId} name={name} businessName={businessName} themeColor={themeColor} preview={preview} />
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Nothing is paid on this website. See the animal and its vaccination record before you pay.</p>
    </div>
  );
}
