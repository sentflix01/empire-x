'use client';
/** An empty post list on someone's profile: nothing posted, or posts kept for approved followers. */
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Relationship } from '@/lib/socialApi';

export default function NoPosts({ relation }: { relation: Relationship | null }) {
  const { t } = useTranslation();
  if (!relation?.needs_approval || relation.following) return <>{t('profile.noPosts')}</>;
  return (
    <span className="flex flex-col items-center gap-2">
      <Lock className="h-5 w-5" aria-hidden="true" />
      <span>{t('followUi.hiddenPosts')}</span>
      {relation.requested && <span>{t('followUi.hiddenWaiting')}</span>}
    </span>
  );
}
