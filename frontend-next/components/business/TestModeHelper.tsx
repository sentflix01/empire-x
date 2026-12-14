'use client';
import React, { useState } from 'react';
import { Check, Copy, FlaskConical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CHAPA_TEST_CARDS, CHAPA_TEST_PHONES, STRIPE_TEST_CARDS, type TestCard } from '@/lib/paymentTestData';

function CopyValue({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value.replace(/\s/g, '')).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }).catch(() => undefined);
      }}
      aria-label={t('testMode.copy', { label })}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-sm text-foreground hover:bg-secondary"
    >
      {value}
      {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
    </button>
  );
}

function Cards({ cards }: { cards: TestCard[] }) {
  const { t } = useTranslation();
  return (
    <ul className="space-y-2">
      {cards.map((c) => (
        <li key={c.number} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-full text-xs font-medium text-foreground sm:w-auto sm:min-w-[9rem]">{c.brand}</span>
          <CopyValue value={c.number} label={t('testMode.cardNumber', { brand: c.brand })} />
          <span className="text-xs text-muted-foreground">{t('testMode.expiryCvv', { expiry: c.expiry, cvv: c.cvv })}{c.note ? ` · ${c.note}` : ''}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "You're in test mode" box with the provider's published test numbers and
 * cards, one tap to copy. Rendered only when the backend reports test keys.
 */
export default function TestModeHelper({ provider }: { provider: 'chapa' | 'stripe' }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'phone' | 'card'>(provider === 'chapa' ? 'phone' : 'card');
  return (
    <section aria-label={t('testMode.sectionLabel')} className="space-y-3 rounded-xl border border-primary/30 bg-primary-subtle p-3 text-primary-subtle-foreground">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <FlaskConical className="h-4 w-4" aria-hidden="true" /> {t('testMode.title')}
      </p>
      <p className="text-xs opacity-90">
        {provider === 'chapa'
          ? t('testMode.chapaHint')
          : t('testMode.stripeHint')}
      </p>
      {provider === 'chapa' && (
        <div role="tablist" aria-label={t('testMode.methodLabel')} className="flex gap-2">
          {(['phone', 'card'] as const).map((method) => (
            <button key={method} type="button" role="tab" aria-selected={tab === method} onClick={() => setTab(method)}
              className={`min-h-9 rounded-full px-3 text-xs font-semibold ${tab === method ? 'bg-primary text-white' : 'border border-primary/30 text-primary-subtle-foreground'}`}>
              {method === 'phone' ? t('testMode.phoneTab') : t('testMode.cardTab')}
            </button>
          ))}
        </div>
      )}
      {provider === 'chapa' && tab === 'phone' ? (
        <ul className="space-y-2.5">
          {CHAPA_TEST_PHONES.map((g) => (
            <li key={g.providers} className="space-y-1">
              <p className="text-xs font-medium">{g.providers}{g.otp ? ` · OTP ${g.otp}` : ''}</p>
              <div className="flex flex-wrap gap-1.5">{g.numbers.map((n) => <CopyValue key={n} value={n} label={t('testMode.testNumber', { provider: g.providers, number: n })} />)}</div>
            </li>
          ))}
          <li className="text-xs opacity-80">{t('testMode.otherFails')}</li>
        </ul>
      ) : (
        <Cards cards={provider === 'chapa' ? CHAPA_TEST_CARDS : STRIPE_TEST_CARDS} />
      )}
    </section>
  );
}
