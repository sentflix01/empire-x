'use client';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import StartBusiness from '@/components/business/StartBusiness';

interface Props {
  children: React.ReactNode;
  /** The signed-in person's own list on this page (GET). If a deleted business left anything in it, the page still opens. */
  leftovers?: string;
  /** Shown under "Start a business": what someone must still reach after deleting a business. */
  after?: React.ReactNode;
}

/**
 * A page that works only with a business (owner, 1 Jan 2027). Someone without
 * one is told how to start instead of seeing the owner's tools empty. This is
 * only what the page shows: the server keeps its own checks.
 */
export default function OwnerPage({ children, leftovers, after }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const social = user?.has_business === false;
  const userId = user?.id;
  const [left, setLeft] = useState<boolean | null>(null);

  useEffect(() => {
    if (!social || !leftovers) return;
    let live = true;
    setLeft(null);
    // Not known (offline, an error): open the page, which says so itself, rather than hide what may be there.
    client.get(leftovers).then(({ data }) => {
      const list = data?.products ?? data; // products come as { products }, coupons as a list
      if (live) setLeft(!Array.isArray(list) || list.length > 0);
    }, () => { if (live) setLeft(true); });
    return () => { live = false; };
  }, [social, leftovers, userId]);

  if (!social || (leftovers && left)) return <>{children}</>;
  if (leftovers && left === null) return (
    <div className="flex justify-center py-20" role="status" aria-label={t('common.loading')}>
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
  return <><StartBusiness />{after}</>;
}
