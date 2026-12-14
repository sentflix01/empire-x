/**
 * starterContent.ts — which categories have their own Studio starter content
 * per business type, and the flag each one sits behind.
 *
 * Business & Commerce (audit 2026-11-27), Health & Medical and Beauty &
 * Personal Care (audits 2026-11-28) and Food & Beverage (audit 2026-11-29), Hospitality & Tourism (audit 2026-12-04) Professional Services (audit 2026-12-05) Education (audit 2026-12-09) Transport & Logistics (audit 2026-12-09) Construction & Trade (audit 2026-12-10) and Agriculture & Farming (audit 2026-12-10): all ten categories. A category
 * added later keeps the older shared sample until its own audit. Add a category here, not in the Studio screens.
 */
import { commerceSample, hasCommerceStarter, type CommerceSample } from '@/lib/commerceStarterContent';
import { healthSample, hasHealthStarter } from '@/lib/healthStarterContent';
import { beautySample, hasBeautyStarter } from '@/lib/beautyStarterContent';
import { foodSample, hasFoodStarter } from '@/lib/foodStarterContent';
import { hospitalitySample, hasHospitalityStarter } from '@/lib/hospitalityStarterContent';
import { professionalSample, hasProfessionalStarter } from '@/lib/professionalStarterContent';
import { educationSample, hasEducationStarter } from '@/lib/educationStarterContent';
import { transportSample, hasTransportStarter } from '@/lib/transportStarterContent';
import { constructionSample, hasConstructionStarter } from '@/lib/constructionStarterContent';
import { agricultureSample, hasAgricultureStarter } from '@/lib/agricultureStarterContent';

/** Flags of the per-category starter content (true = on). Missing means on. */
export interface StarterFlags { commerceStarter?: boolean; healthStarter?: boolean; beautyStarter?: boolean; foodStarter?: boolean; hospitalityStarter?: boolean; professionalStarter?: boolean; educationStarter?: boolean; transportStarter?: boolean; constructionStarter?: boolean; agricultureStarter?: boolean }

const REGISTRY: Record<string, { flag: keyof StarterFlags; has: (t: string) => boolean; sample: (t: string, premium: boolean, base: Record<string, unknown>) => CommerceSample | null }> = {
  'Business & Commerce': { flag: 'commerceStarter', has: hasCommerceStarter, sample: commerceSample },
  'Health & Medical': { flag: 'healthStarter', has: hasHealthStarter, sample: healthSample },
  'Beauty & Personal Care': { flag: 'beautyStarter', has: hasBeautyStarter, sample: beautySample },
  'Food & Beverage': { flag: 'foodStarter', has: hasFoodStarter, sample: foodSample },
  'Hospitality & Tourism': { flag: 'hospitalityStarter', has: hasHospitalityStarter, sample: hospitalitySample },
  'Professional Services': { flag: 'professionalStarter', has: hasProfessionalStarter, sample: professionalSample },
  'Education': { flag: 'educationStarter', has: hasEducationStarter, sample: educationSample },
  'Transport & Logistics': { flag: 'transportStarter', has: hasTransportStarter, sample: transportSample },
  'Construction & Trade': { flag: 'constructionStarter', has: hasConstructionStarter, sample: constructionSample },
  'Agriculture & Farming': { flag: 'agricultureStarter', has: hasAgricultureStarter, sample: agricultureSample },
};

/** The type's own starter content when its category has one and its flag is on; otherwise null. */
export function categoryStarterSample(templateName: string, category: string, premium: boolean, base: Record<string, unknown>, flags: StarterFlags = {}): CommerceSample | null {
  const entry = REGISTRY[category];
  if (!entry || flags[entry.flag] === false) return null;
  return entry.sample(templateName, premium, base);
}

export function hasCategoryStarter(templateName: string, category: string, flags: StarterFlags = {}): boolean {
  const entry = REGISTRY[category];
  return !!entry && flags[entry.flag] !== false && !!templateName && entry.has(templateName);
}
