/** "Download my data" and what to know before deleting the account (backend/lib/accountDeletionSummary.ts). */
import client from '@/lib/api/client';

export interface AccountDeletionSummary {
  block: { code: 'WALLET_BALANCE' | 'OPEN_ORDERS'; message: string } | null;
  has_password: boolean;
  businesses: number;
  websites: number;
  listings: number;
  shop_erased: boolean;
  unused_gift_cards: { cards: number; visits: number; amounts: Array<{ currency: string; total: number }> };
  plan_running: boolean;
  memberships: number;
  loyalty_cards: number;
}

/** Throws when it cannot be loaded, so the window never shows "nothing to worry about" instead. */
export async function fetchDeletionSummary(): Promise<AccountDeletionSummary> {
  const { data } = await client.get<AccountDeletionSummary>('/api/auth/me/deletion-summary');
  if (typeof data?.has_password !== 'boolean' || !Array.isArray(data.unused_gift_cards?.amounts)) throw new Error('unexpected deletion summary');
  return data;
}

/** Saves the whole export (profile, posts, orders, messages sent, shop, wallet) as a JSON file. */
export async function downloadMyData(): Promise<void> {
  const res = await client.get('/api/auth/me/export');
  const url = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-nodbusiness-data.json';
  a.click();
  URL.revokeObjectURL(url);
}
