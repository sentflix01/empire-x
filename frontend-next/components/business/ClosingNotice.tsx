'use client';
/**
 * The owner's closing announcement, shown on a business's website and profile
 * while an approved deletion request runs its closing period
 * (decision 2026-12-08). Renders nothing for a business that is not closing.
 */
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Megaphone } from 'lucide-react';
import client from '@/lib/api/client';

interface Notice { closes_at: string; title: string; message: string }

export default function ClosingNotice({ businessId, className = '' }: { businessId: string | number | null | undefined; className?: string }) {
  const { t, i18n } = useTranslation();
  const [notice, setNotice] = useState<Notice | null>(null);
  const id = businessId ? String(businessId) : null;

  useEffect(() => {
    setNotice(null);
    if (!id) return;
    let alive = true;
    client.get<{ notice: Notice | null }>(`/api/businesses/${id}/closing-notice`)
      .then(({ data }) => { if (alive) setNotice(data?.notice ?? null); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [id]);

  if (!notice) return null;
  const date = new Date(notice.closes_at).toLocaleDateString(i18n.language, { dateStyle: 'long' });
  return (
    <aside
      aria-label={t('closingNotice.label')}
      className={`rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm ${className}`}
    >
      <p className="flex items-center gap-2 font-semibold">
        <Megaphone className="w-4 h-4 text-destructive" aria-hidden="true" />
        {notice.title}
      </p>
      <p className="mt-1 text-xs font-medium text-destructive">{t('closingNotice.title', { date })}</p>
      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{notice.message}</p>
    </aside>
  );
}
