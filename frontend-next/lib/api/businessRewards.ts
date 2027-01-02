/** The numbers behind a business's rewards, for its owner and admins (backend/routes/businessRewards.ts; DECISIONS 2027-01-02). */
import client from '@/lib/api/client';

export type RewardKind = 'customers' | 'rating';
export interface RewardProgress {
  customers: { count: number; level: number; next: number | null; removed: boolean };
  rating: { average: number; reviews: number; earned: boolean; min_average: number; min_reviews: number; removed: boolean };
  /** null until the first daily count. */
  counted_at: string | null;
}

const path = (businessId: string) => `/api/businesses/${encodeURIComponent(businessId)}/rewards`;

/** Throws when it cannot be loaded, so a page never shows zeros instead. */
export async function fetchRewardProgress(businessId: string): Promise<RewardProgress> {
  const { data } = await client.get<RewardProgress>(path(businessId));
  if (!data?.customers || !data.rating) throw new Error('unexpected reward progress');
  return data;
}
/** Admins only: with a reason the reward is taken away, without one it is given back. */
export const changeReward = async (businessId: string, kind: RewardKind, reason: string | null): Promise<RewardProgress> =>
  (await client.put<RewardProgress>(`${path(businessId)}/${kind}`, { removed: reason !== null, ...(reason === null ? {} : { reason }) })).data;
