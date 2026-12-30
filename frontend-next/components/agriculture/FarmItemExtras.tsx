'use client';
/**
 * What a farm item card adds under its price (Agriculture & Farming audit
 * F-002 to F-006, F-009; owner decisions 10 Dec 2026). Builder A.
 *   - "per kg · Minimum 50 kg", the season ("Pre-order: available from …",
 *     "Sold out for now") and the registration number of a pesticide, seed or
 *     vet medicine;
 *   - an export lot's facts with "Request a sample" and "Ask for an offer";
 *   - "Ask before buying" for a product the owner sells only after a word.
 * Each part shows only while its flag is on; the server applies the same rules.
 */
import React, { useState } from 'react';
import { availabilityText, amountText, itemRules, lotFacts, type FarmItem } from '@/lib/agriculture';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fillForWhiteText } from '@/lib/contrast';
import ProSheet from '@/components/professional/ProSheet';
import { FarmEnquiryForm, LotRequestForm, type LotKind } from './FarmForms';
import { FactsLine, ValueIn } from '@/components/showroom/ValueText';
import { useTranslation } from 'react-i18next';

const pill = 'min-h-9 rounded-full px-4 text-xs font-semibold';

export default function FarmItemExtras({ item, name, showroomId, businessName, themeColor, preview = false }: {
  item: FarmItem; name: string; showroomId: string | null; businessName?: string; themeColor: string; preview?: boolean;
}) {
  const { t } = useTranslation();
  const units = useFeatureFlag('farm-units', true);
  const lots = useFeatureFlag('export-lots', true);
  const [lotOpen, setLotOpen] = useState<LotKind | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const r = itemRules(item);
  const reg = typeof item.registrationNo === 'string' ? item.registrationNo.trim() : '';
  const facts = lots && r.exportLot ? lotFacts(item) : [];
  const season = units ? availabilityText(r) : null;
  const canAsk = !!showroomId || preview;

  return (
    <div className="mt-1 space-y-1.5 text-xs">
      {units && r.unit && (
        <p data-testid="farm-unit" className="text-muted-foreground">{t('site.farm.per', { unit: r.unit })}{r.minOrder ? <> · <ValueIn text={t('site.farm.minimum', { amount: amountText(r.minOrder, r.unit) })} value={r.minOrder} /></> : ''}</p>
      )}
      {season && (
        <p data-testid="farm-availability" className={`inline-block rounded-full px-2 py-0.5 font-medium ${r.availability === 'soldout' ? 'bg-secondary text-muted-foreground' : 'bg-primary-subtle text-primary'}`}>{season}</p>
      )}
      {reg && <p data-testid="farm-registration" className="text-muted-foreground"><ValueIn text={t('site.farm.registration', { number: reg })} value={reg} /></p>}
      {facts.length > 0 && <p data-testid="farm-lot" className="text-muted-foreground"><FactsLine facts={facts} /></p>}

      {lots && r.exportLot && canAsk && (
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <button type="button" onClick={() => setLotOpen('sample')} data-testid="lot-sample" aria-label={t('site.farm.sampleOf', { name })}
            className={`${pill} border border-border hover:bg-secondary`}>{t('site.farm.sample')}</button>
          <button type="button" onClick={() => setLotOpen('offer')} data-testid="lot-offer" aria-label={t('site.farm.offerOn', { name })}
            className={`${pill} text-white hover:opacity-90`} style={{ backgroundColor: fillForWhiteText(themeColor) }}>{t('site.farm.offer')}</button>
        </div>
      )}
      {units && r.askFirst && !r.exportLot && canAsk && (
        <div className="flex justify-center pt-1">
          <button type="button" onClick={() => setAskOpen(true)} data-testid="ask-first" aria-label={t('site.farm.askFirstOf', { name })}
            className={`${pill} text-white hover:opacity-90`} style={{ backgroundColor: fillForWhiteText(themeColor) }}>{t('site.farm.askFirst')}</button>
        </div>
      )}

      {lotOpen && (
        <ProSheet title={lotOpen === 'sample' ? t('site.farm.sampleTitle', { name }) : t('site.farm.offerTitle', { name })} subtitle={businessName} onClose={() => setLotOpen(null)}>
          <LotRequestForm lot={name} kind={lotOpen} showroomId={showroomId} preview={preview} />
        </ProSheet>
      )}
      {askOpen && (
        <ProSheet title={t('site.enquiry.askAbout', { name })} subtitle={businessName} onClose={() => setAskOpen(false)}>
          <p className="mb-3 text-sm text-muted-foreground">{t('site.farm.askFirstNote')}</p>
          <FarmEnquiryForm endpoint="/api/direct-orders/item-enquiry" field="item" name={name} kind="question" showroomId={showroomId} preview={preview}
            placeholder={t('site.farm.askFirstPlaceholder')} />
        </ProSheet>
      )}
    </div>
  );
}
