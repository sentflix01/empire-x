'use client';
import React, { useEffect, useState } from 'react';
import { ChevronDown, Copy, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import '@/lib/english/paymentAccounts';
import '@/lib/english/studio';
import client from '@/lib/api/client';

interface Signup { email: string; created_at: string }

/** Owner-only: the emails visitors left in this website's Email sign-up section. */
export default function NewsletterSignupsPanel({ showroomId }: { showroomId: string }) {
  const { t } = useTranslation();
  const [data, setData] = useState<{ total: number; signups: Signup[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    client.get(`/api/showrooms/${showroomId}/newsletter`)
      .then(({ data: body }) => { if (!cancelled) setData(body); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [showroomId]);

  const copyAll = () => {
    const list = (data?.signups ?? []).map((s) => s.email).join(', ');
    navigator.clipboard?.writeText(list).then(() => toast.success(t('studio.signups.copied'))).catch(() => toast.error(t('studio.signups.copyFailed')));
  };

  return (
    <details className="mb-4 rounded-2xl border border-border/50 bg-card p-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
        <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
        {t('studio.signups.title')} {data ? `(${data.total})` : ''}
        <span className="ml-auto text-xs font-normal text-muted-foreground">{t('studio.signups.private')}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </summary>
      <div className="mt-3 text-sm">
        {failed ? (
          <p className="text-muted-foreground">{t('studio.signups.loadFailed')}</p>
        ) : !data ? (
          <p role="status" className="text-muted-foreground">{t('paymentAccounts.loading')}</p>
        ) : data.total === 0 ? (
          <p className="text-muted-foreground">{t('studio.signups.empty')}</p>
        ) : (
          <>
            <ul className="max-h-60 divide-y divide-border/40 overflow-y-auto">
              {data.signups.map((s) => (
                <li key={s.email} className="flex items-center justify-between gap-2 py-1.5">
                  <a href={`mailto:${s.email}`} className="truncate hover:underline">{s.email}</a>
                  <span className="shrink-0 text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
            <button type="button" onClick={copyAll} className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-4 text-xs font-medium hover:bg-secondary">
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {t('studio.signups.copyAll')}
            </button>
          </>
        )}
      </div>
    </details>
  );
}
