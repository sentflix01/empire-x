/** The plan level a business has right now, for showing or locking paid tools. The server checks again. */
import client from '@/lib/api/client';

const LEVELS = ['freemium', 'normal', 'premium', 'pro'] as const;
export type PlanLevel = typeof LEVELS[number];

/** The level of a subscription row: a paid period that has ended counts as Free. */
export function levelOf(sub: { tier?: string | null; current_period_end?: string | null } | null | undefined): PlanLevel {
  const tier = LEVELS.find((l) => l === sub?.tier) ?? 'freemium';
  const end = sub?.current_period_end ? new Date(sub.current_period_end).getTime() : 0;
  return end > Date.now() ? tier : 'freemium';
}

export const levelMeets = (level: PlanLevel, required: PlanLevel) => LEVELS.indexOf(level) >= LEVELS.indexOf(required);

/** Each business has its own plan. Without an id, the caller's only business. */
export async function fetchPlanLevel(businessId?: string | null): Promise<PlanLevel> {
  try {
    const { data } = await client.get('/api/subscriptions/my', { params: businessId ? { businessId } : {} });
    return levelOf(data);
  } catch { return 'freemium'; }
}
