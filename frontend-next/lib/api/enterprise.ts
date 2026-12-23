/** Admin → Enterprise (backend routes/admin.ts, lib/enterprise.ts). */
import client from './client';

export interface EnterpriseBusiness {
  id: string;
  business_name: string;
  owner_email: string;
  tier: string;
  current_period_end: string | null;
  /** Set while an agreement runs. */
  enterprise_until: string | null;
}

/** Running agreements; with a search, any business by name or owner email. */
export async function fetchEnterprise(q = ''): Promise<EnterpriseBusiness[]> {
  const { data } = await client.get<{ businesses: EnterpriseBusiness[] }>('/api/admin/enterprise', { params: { q } });
  return Array.isArray(data?.businesses) ? data.businesses : [];
}

/** Starts or changes an agreement. `lastDay` is YYYY-MM-DD, that day included. */
export async function setEnterprise(id: string, lastDay: string, note: string): Promise<void> {
  await client.put(`/api/admin/enterprise/${id}`, { last_day: lastDay, note });
}

/** Ends an agreement now; the business keeps Pro until the agreed day. */
export async function endEnterprise(id: string): Promise<void> {
  await client.delete(`/api/admin/enterprise/${id}`);
}
