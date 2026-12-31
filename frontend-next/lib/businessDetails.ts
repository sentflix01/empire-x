/**
 * The optional details of a business: contact links, legal details and the
 * return policy (backend/routes/businessDetails.ts; DECISIONS 2026-12-31).
 * Opening hours are on the business record itself (`business_hours`).
 */
import client from '@/lib/api/client';

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'youtube', 'linkedin'] as const;
export const SOCIAL_NAMES: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' };

export interface BusinessDetails {
  whatsapp?: string | null;
  telegram?: string | null;
  website?: string | null;
  social_links?: Record<string, string>;
  seller_kind?: 'registered' | 'individual' | null;
  legal_name?: string | null;
  manager_name?: string | null;
  registration_number?: string | null;
  license_number?: string | null;
  license_issuer?: string | null;
  /** YYYY-MM-DD */
  license_valid_until?: string | null;
  license_expired?: boolean;
  return_policy?: string | null;
  /** Owner and admins only. */
  tin?: string | null;
  show_license?: boolean;
  show_manager?: boolean;
}

const TEXT = ['whatsapp', 'telegram', 'website', 'seller_kind', 'legal_name', 'manager_name', 'registration_number',
  'license_number', 'license_issuer', 'license_valid_until', 'return_policy', 'tin'] as const;
export type DetailsText = (typeof TEXT)[number];

/** The form's values: every text is a string, empty when not set. */
export type DetailsForm = Record<DetailsText, string> & { social_links: Record<string, string>; show_license: boolean; show_manager: boolean };

export function detailsForm(saved: BusinessDetails = {}): DetailsForm {
  const texts = Object.fromEntries(TEXT.map((key) => [key, saved[key] ?? ''])) as Record<DetailsText, string>;
  return { ...texts, social_links: { ...saved.social_links }, show_license: saved.show_license === true, show_manager: saved.show_manager === true };
}

const path = (businessId: string) => `/api/businesses/${encodeURIComponent(businessId)}/details`;

/** What customers see, for everyone, the owner included. */
export const getPublicDetails = async (businessId: string) => (await client.get<BusinessDetails>(`${path(businessId)}?view=public`)).data;
/** Everything, for the owner's form. */
export const getOwnDetails = async (businessId: string) => (await client.get<BusinessDetails>(path(businessId))).data;
export const saveDetails = async (businessId: string, form: DetailsForm) => { await client.put(path(businessId), form); };
