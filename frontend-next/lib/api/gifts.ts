/**
 * gifts.ts — gift cards and packages (Beauty & Personal Care audit F-005,
 * backend/routes/giftCards.ts and POST /api/direct-orders/gifts).
 */
import client from './client';

export interface GiftOffer {
  id: string; business_id: string; kind: 'gift_card' | 'package'; name: string; description: string | null;
  price: number; currency: string; value: number | null; visits: number | null; service_id: string | null; service_name: string | null;
  valid_days: number; active: boolean;
}
export interface GiftCode {
  id: string; kind: 'gift_card' | 'package'; name: string; code_last4: string; currency: string;
  initial_value: number | null; balance: number | null; initial_visits: number | null; visits_left: number | null;
  expires_at: string; expired: boolean; buyer_name?: string | null; gift_recipient_name?: string | null;
}

const base = (businessId: string) => `/api/businesses/${encodeURIComponent(businessId)}`;

export async function listGiftOffers(businessId: string): Promise<{ enabled: boolean; offers: GiftOffer[] }> {
  const { data } = await client.get(`${base(businessId)}/gift-offers`);
  return { enabled: data?.enabled === true, offers: Array.isArray(data?.offers) ? data.offers : [] };
}

export async function buyGift(body: { offer_id: string; buyer_name: string; buyer_phone: string; buyer_email: string; recipient_name?: string; language?: 'en' | 'am' }) {
  const { data } = await client.post('/api/direct-orders/gifts', body);
  return data as { access_token: string; order: Record<string, unknown> };
}

// Owner
export async function createGiftOffer(businessId: string, body: Partial<GiftOffer>) {
  const { data } = await client.post(`${base(businessId)}/gift-offers`, body);
  return data.offer as GiftOffer;
}
export async function updateGiftOffer(businessId: string, id: string, body: Partial<GiftOffer>) {
  const { data } = await client.put(`${base(businessId)}/gift-offers/${encodeURIComponent(id)}`, body);
  return data.offer as GiftOffer;
}
export async function deleteGiftOffer(businessId: string, id: string): Promise<{ hidden: boolean }> {
  const { data } = await client.delete(`${base(businessId)}/gift-offers/${encodeURIComponent(id)}`);
  return { hidden: data?.hidden === true };
}
export async function lookupGiftCode(businessId: string, code: string) {
  const { data } = await client.post(`${base(businessId)}/gift-codes/lookup`, { code });
  return data as { code: GiftCode; uses: Array<{ amount: number | null; visits: number | null; note: string | null; created_at: string }> };
}
/** `idempotencyKey`: the same key for a retry of the same use, so it is taken once (QA pass 2 D-6). */
export async function redeemGiftCode(businessId: string, body: { code: string; amount?: number; visits?: number; note?: string }, idempotencyKey?: string) {
  const { data } = await client.post(`${base(businessId)}/gift-codes/redeem`, body, idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined);
  return data.code as GiftCode;
}
export async function listGiftCodes(businessId: string): Promise<GiftCode[]> {
  const { data } = await client.get(`${base(businessId)}/gift-codes`);
  return Array.isArray(data?.codes) ? data.codes : [];
}
export async function resendGiftCode(orderId: string) {
  const { data } = await client.post(`/api/direct-orders/${encodeURIComponent(orderId)}/resend-gift-code`);
  return data as { sent: boolean; code_last4: string };
}
