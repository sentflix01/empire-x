'use client';
/**
 * Follow / Requested / Following (DECISIONS 2026-12-28 "Follow requests").
 *
 * The server decides what a press does: follow at once, ask first when the person's posts are not for everyone, take the
 * request back, or unfollow. The button shows what the server answered. Unfollowing someone who must accept followers
 * asks first, because following them again means asking again.
 */
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { relationship, toggleFollow, type FollowState } from '@/lib/socialApi';

interface FollowButtonProps {
  userId: string;
  name: string;
  following: boolean;
  requested?: boolean;
  onChange?: (state: FollowState) => void;
}

export default function FollowButton({ userId, name, following, requested = false, onChange }: FollowButtonProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<FollowState>({ following, requested });
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { setState({ following, requested }); }, [following, requested]);

  const press = async () => {
    setBusy(true);
    try {
      const next = await toggleFollow(userId);
      setState(next);
      onChange?.(next);
      if (next.requested) toast.success(t('followUi.sent'));
      else if (state.requested && !next.following) toast.success(t('followUi.cancelled'));
    } catch (err) {
      toast.error(apiErrorMessage(err, t('followUi.failed')));
    }
    setBusy(false);
  };

  const onClick = async () => {
    if (!state.following) { await press(); return; }
    setBusy(true);
    const mustAskAgain = await relationship(userId).then((r) => Boolean(r.needs_approval)).catch(() => false);
    setBusy(false);
    if (mustAskAgain) setConfirming(true); else await press();
  };

  const kind = state.following ? 'unfollow' : state.requested ? 'cancel' : 'follow';
  return (
    <>
      <button
        type="button"
        data-page-guide="friends-follow-btn"
        onClick={() => void onClick()}
        aria-disabled={busy}
        disabled={busy}
        aria-label={t(`followUi.${kind}Name`, { name })}
        className={`tap-target relative min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
          kind === 'follow'
            ? 'bg-primary text-white hover:bg-primary-hover'
            : 'bg-secondary text-foreground hover:bg-destructive/10 hover:text-destructive'
        }`}
      >
        {kind === 'follow' ? t('common.follow') : kind === 'cancel' ? t('followUi.requested') : t('common.unfollow')}
      </button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('followUi.unfollowTitle', { name })}
        description={t('followUi.unfollowText')}
        confirmLabel={t('common.unfollow')}
        cancelLabel={t('common.cancel')}
        onConfirm={press}
      />
    </>
  );
}
