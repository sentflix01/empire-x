'use client';

import { useTranslation } from 'react-i18next';
import '@/lib/english/admin';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

/**
 * Server settings to fix before launch (audit NB-311, NB-313, NB-449). The
 * backend sends them to admins only, as short states and never as values
 * (backend/lib/securitySettings.ts, lib/databaseSettings.ts).
 */
const CHECKS: Array<{ key: string; ok: (value: string) => boolean }> = [
  { key: 'payments', ok: (v) => v === 'live keys' },
  { key: 'mfa_key', ok: (v) => v === 'set' },
  { key: 'jwt_secret', ok: (v) => v === 'ok' },
  { key: 'statement_timeout', ok: (v) => /^\d+(ms|s)$/.test(v) || v === '1min' },
];

export default function ServerSettings({ services }: { services?: Record<string, unknown> | null }) {
  const { t } = useTranslation();
  const rows = CHECKS.flatMap((c) => {
    const value = services?.[c.key];
    return typeof value === 'string' ? [{ ...c, value, good: c.ok(value) }] : [];
  });
  if (!rows.length) return null;
  return (
    <section aria-label={t('admin.serverSettings.title')} className="rounded-2xl border border-border/50 bg-card p-4">
      <h3 className="mb-2 text-xs font-semibold">{t('admin.serverSettings.title')}</h3>
      <ul className="space-y-2">
        {rows.map(({ key, value, good }) => (
          <li key={key} className="flex items-start gap-2 text-xs">
            {good
              ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />}
            <span><span className="font-medium">{t(`admin.serverSettings.${key}`)}:</span> {value}{!good && <span className="text-muted-foreground"> — {t(`admin.serverSettings.${key}Fix`)}</span>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
