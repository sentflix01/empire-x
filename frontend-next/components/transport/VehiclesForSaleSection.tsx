'use client';
/**
 * VehiclesForSaleSection — cars a dealer or importer lists for sale
 * (Transport & Logistics audit F-005; owner decision 10 Dec 2026). Builder A.
 * Each car shows the year, mileage, fuel, gearbox and duty status the owner
 * typed. "Ask about this car" and "Book a viewing" send an enquiry, never a
 * shop order: cars are not bought or paid for through the website.
 */
import React from 'react';
import { Car } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { themeTextStyle } from '@/lib/contrast';
import VehicleEnquiryButtons from './VehicleEnquiry';
import { FactsLine } from '@/components/showroom/ValueText';

export interface VehicleForSale {
  name?: string; photo?: string; price?: string; year?: string; mileage?: string;
  fuel?: string; gearbox?: string; duty?: string; desc?: string;
}

/** The short facts line under a car, in the order buyers compare them. */
export function vehicleFacts(v: VehicleForSale): string[] {
  return [v.year, v.mileage, v.fuel, v.gearbox, v.duty].map((x) => String(x ?? '').trim()).filter(Boolean);
}

export default function VehiclesForSaleSection({ sectionIndex, title, description, vehicles, showroomId, businessName, themeColor, preview = false }: {
  sectionIndex: number; title: string; description?: string; vehicles: VehicleForSale[]; showroomId: string | null;
  businessName?: string; themeColor: string; preview?: boolean;
}) {
  const list = vehicles.filter((v) => String(v.name ?? '').trim());
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10" data-testid="vehicles-for-sale">
      <div className="flex items-center gap-2 mb-2">
        <Car className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground mb-4">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((v, i) => {
          const facts = vehicleFacts(v);
          const name = String(v.name).trim();
          return (
            <article key={i} className="overflow-hidden rounded-xl border border-border/40 bg-card">
              {v.photo && <SafeImage fill={false} width={800} height={600} loading="lazy" src={v.photo} alt={name} className="aspect-[4/3] w-full object-cover" />}
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold">{name}</h3>
                  {v.price?.trim() && <p className="biz-text shrink-0 text-sm font-semibold" style={{ ...themeTextStyle(themeColor) }}>{v.price.trim()}</p>}
                </div>
                {facts.length > 0 && <p data-testid="vehicle-facts" className="text-xs text-muted-foreground"><FactsLine facts={facts} /></p>}
                {v.desc?.trim() && <p className="text-xs text-muted-foreground line-clamp-3">{v.desc.trim()}</p>}
                <VehicleEnquiryButtons showroomId={showroomId} vehicle={name} businessName={businessName} themeColor={themeColor} preview={preview} />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
