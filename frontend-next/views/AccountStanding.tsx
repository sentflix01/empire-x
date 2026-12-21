'use client';
/**
 * Settings → Account standing (audit NB-012): the moderation decisions about
 * the signed-in person (content removed, warnings, suspensions), the state of
 * each appeal, and a form to appeal one. Moderation notices link here.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Loader2, ShieldCheck } from 'lucide-react';
import DecisionList from '@/components/appeals/DecisionList';
import ErrorBoundary from '@/components/ErrorBoundary';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import { APPEAL_WINDOW_DAYS, fetchMyDecisions, submitAppeal, type MyDecision } from '@/lib/api/appeals';

function AccountStandingView() {
  const { t } = useTranslation();
  const [decisions, setDecisions] = useState<MyDecision[] | null>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      setDecisions(await fetchMyDecisions());
      setLoadError('');
    } catch (err) {
      setLoadError(String(apiErrorBody(err)?.error ?? t('appeals.loadFailed')));
    }
    // The error text follows the language; the list is not reloaded for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { void load(); }, [load]);

  const onAppeal = async (decisionId: string, statement: string) => {
    try {
      await submitAppeal(decisionId, statement);
    } catch (err) {
      throw new Error(String(apiErrorBody(err)?.error ?? t('appeals.submitFailed')), { cause: err });
    }
    toast.success(t('appeals.sentApp'));
    await load();
  };

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-10">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-primary" aria-hidden />
        <h1 className="font-bold text-lg leading-tight">{t('appeals.standingTitle')}</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        <Trans i18nKey="appeals.standingIntro" values={{ days: APPEAL_WINDOW_DAYS }}
          components={{ a: <Link href="/community-guidelines" className="text-primary hover:underline" /> }} />
      </p>
      {loadError ? (
        <p role="alert" className="text-sm text-destructive">{loadError}</p>
      ) : decisions === null ? (
        <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" aria-label={t('common.loading')} /></div>
      ) : (
        <DecisionList decisions={decisions} onAppeal={onAppeal} />
      )}
    </div>
  );
}

export default function AccountStanding() {
  return <ErrorBoundary><AccountStandingView /></ErrorBoundary>;
}
