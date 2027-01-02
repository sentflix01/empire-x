'use client';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award } from 'lucide-react';
import { toast } from 'sonner';
import RemoveWithReasonDialog from '@/components/ui/RemoveWithReasonDialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { changeReward, fetchRewardProgress, type RewardKind, type RewardProgress } from '@/lib/api/businessRewards';
import { apiErrorMessage } from '@/lib/apiErrorMessage';

/** What everybody sees, from the business itself (DECISIONS 2027-01-02). */
export interface EarnedRewards { customers: number; highlyRated: boolean }
/** The rule of Highly rated (backend/lib/businessRewards.ts). */
const RATED_RULE = { average: 4.8, reviews: 10 };

type Row = { reward_customers?: unknown; reward_highly_rated?: unknown } | null | undefined;
export const rewardsOf = (row: Row): EarnedRewards => ({ customers: Number(row?.reward_customers) || 0, highlyRated: row?.reward_highly_rated === true });

function useRewardList() {
  const { t } = useTranslation();
  return ({ customers, highlyRated }: EarnedRewards) => [
    ...(customers > 0 ? [{ kind: 'customers' as const, name: customers === 10 ? t('rewards.first10') : t('rewards.customers', { n: customers }), rule: t('rewards.customersRule', { n: customers }) }] : []),
    ...(highlyRated ? [{ kind: 'rating' as const, name: t('rewards.highlyRated'), rule: t('rewards.ratedRule', RATED_RULE) }] : []),
  ];
}

/** One short line for a business card; a tap shows how each reward is earned. Nothing when there is none, and never taller than the card's row. */
export function RewardLine({ earned }: { earned: EarnedRewards }) {
  const { t } = useTranslation();
  const list = useRewardList()(earned);
  if (!list.length) return null;
  const text = earned.customers > 0 ? t('rewards.short', { n: earned.customers }) : t('rewards.highlyRated');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" data-testid="reward-line" aria-label={t('rewards.open', { rewards: list.map((r) => r.name).join(', ') })}
          className="-my-1 me-1 inline-flex min-h-6 shrink-0 items-center gap-1 text-xs font-medium text-foreground hover:underline">
          <Award className="h-3.5 w-3.5 text-brand-secondary" aria-hidden="true" />{text}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={t('rewards.title')} className="space-y-3 text-sm">
        {list.map((r) => <div key={r.kind}><p className="font-semibold">{r.name}</p><p className="text-xs text-muted-foreground">{r.rule}</p></div>)}
        <p className="text-xs text-muted-foreground">{t('rewards.note')}</p>
      </PopoverContent>
    </Popover>
  );
}

/** The rewards of one business under About. The owner also sees how far the next one is; an admin can take one away or give it back. */
export default function Rewards({ businessId, earned, isOwner, isAdmin }: { businessId: string; earned: EarnedRewards; isOwner: boolean; isAdmin: boolean }) {
  const { t, i18n } = useTranslation();
  const rewardList = useRewardList();
  const [progress, setProgress] = useState<RewardProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<{ kind: RewardKind; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inside = isOwner || isAdmin;

  useEffect(() => {
    setProgress(null);
    setFailed(false);
    if (!inside) return;
    let current = true;
    fetchRewardProgress(businessId).then((p) => { if (current) setProgress(p); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [businessId, inside]);

  // After an admin's change the answer is newer than the page's business.
  const list = rewardList(progress ? { customers: progress.customers.level, highlyRated: progress.rating.earned } : earned);
  if (!list.length && !inside) return null;

  const giveBack = async (kind: RewardKind) => {
    setBusy(true);
    try { setProgress(await changeReward(businessId, kind, null)); } catch (err) { toast.error(apiErrorMessage(err, t('rewards.changeFailed'))); }
    setBusy(false);
  };
  const number = (n: number) => n.toLocaleString(i18n.language);
  const adminButton = 'inline-flex min-h-8 shrink-0 items-center rounded-full border border-border px-3 text-xs font-medium hover:bg-secondary disabled:opacity-50';
  const headingId = `rewards-${businessId}`;

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-border/50 p-4">
      <h3 id={headingId} className="flex items-center gap-2 text-sm font-semibold"><Award className="h-4 w-4 text-brand-secondary" aria-hidden="true" />{t('rewards.title')}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{t('rewards.note')}</p>
      {list.length > 0 && (
        <ul className="mt-3 space-y-3">
          {list.map((r) => (
            <li key={r.kind} className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-sm font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.rule}</p></div>
              {isAdmin && <button type="button" className={adminButton} aria-label={t('rewards.removeItem', { name: r.name })} onClick={() => setRemoving({ kind: r.kind, name: r.name })}>{t('rewards.remove')}</button>}
            </li>
          ))}
        </ul>
      )}
      {inside && failed && <p role="alert" className="mt-3 text-xs text-destructive">{t('rewards.loadFailed')}</p>}
      {inside && progress && (
        <div className="mt-3 space-y-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">
          <p>{t(isOwner ? 'rewards.onlyYou' : 'rewards.onlyAdmins')}</p>
          {(['customers', 'rating'] as const).filter((kind) => progress[kind].removed).map((kind) => (
            <div key={kind} className="flex items-center justify-between gap-3">
              <p className="font-medium text-destructive">{t(`rewards.removed.${kind}`)}</p>
              {isAdmin && <button type="button" disabled={busy} className={adminButton} aria-label={t(`rewards.giveBackItem.${kind}`)} onClick={() => void giveBack(kind)}>{t('rewards.giveBack')}</button>}
            </div>
          ))}
          {progress.counted_at === null ? <p>{t('rewards.notCounted')}</p> : (
            <>
              {!progress.customers.removed && progress.customers.next !== null && (
                <div>
                  <p id={`${headingId}-next`} className="text-foreground">{t('rewards.nextCustomers', { n: number(progress.customers.count), goal: number(progress.customers.next) })}</p>
                  <progress aria-labelledby={`${headingId}-next`} max={progress.customers.next} value={progress.customers.count}
                    className="mt-1 h-1.5 w-full appearance-none overflow-hidden rounded-full bg-secondary [&::-moz-progress-bar]:bg-brand-secondary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-brand-secondary" />
                </div>
              )}
              {!progress.rating.removed && !progress.rating.earned && (
                <p className="text-foreground">{progress.rating.reviews < progress.rating.min_reviews
                  ? t('rewards.nextReviews', { n: number(progress.rating.reviews), goal: number(progress.rating.min_reviews) })
                  : t('rewards.nextAverage', { average: number(progress.rating.average), goal: number(progress.rating.min_average) })}</p>
              )}
              <p>{t('rewards.daily')}</p>
            </>
          )}
        </div>
      )}
      {removing && (
        <RemoveWithReasonDialog title={t('rewards.removeItem', { name: removing.name })} onClose={() => setRemoving(null)}
          onRemove={async (reason) => setProgress(await changeReward(businessId, removing.kind, reason))} />
      )}
    </section>
  );
}
