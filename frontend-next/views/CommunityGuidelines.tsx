'use client';
/**
 * Community Guidelines (audit NB-117). The rules for everything people post,
 * send and sell, how we enforce them and how to contest a decision.
 *
 * The source text is docs/trust-safety/COMMUNITY_STANDARDS.md; keep the two in
 * step and update POLICY_DATES.guidelines when either changes. The words are in
 * locales/en.json (`guidelines`), so they can be translated (audit NB-327); the
 * English is the version that counts. Enforcement here
 * must match what the product does (backend/lib/moderation.ts: remove, warn,
 * suspend, each with a reason sent to the person; backend/lib/clef.ts: automatic
 * check of posts and messages). Appeals: backend/lib/appeals.ts, in the app
 * (/account/standing) and signed out (/appeal).
 */
import React from 'react';
import Link from 'next/link';
import { Trans, useTranslation } from 'react-i18next';
import '@/lib/english/guidelines';
import { BookOpen } from 'lucide-react';
import { APPEAL_REPLY_DAYS, APPEAL_WINDOW_DAYS, CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME, POLICY_DATES, mailto } from '@/lib/legalIdentity';

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="border-b border-border/40 px-5 py-4 last:border-0">
      <h3 id={`${id}-title`} className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  );
}

/** The guidelines themselves; shown on /community-guidelines and in the Service Agreement tab. */
export function CommunityGuidelinesContent() {
  const { t } = useTranslation();
  // The email address is filled in by <Trans>.
  // eslint-disable-next-line jsx-a11y/anchor-has-content
  const appealLink = <a href={mailto('Appeal')} className="text-primary hover:underline" />;
  return (
    <div className="overflow-hidden rounded-2xl border border-border/50 bg-card">
      <Section id="cg-intro" title={t('guidelines.intro.title')}>
        <p><Trans i18nKey="guidelines.intro.p1" components={{ a: <Link href="/service-agreement?tab=terms" className="text-primary hover:underline" />, a2: <Link href="/service-agreement?tab=seller" className="text-primary hover:underline" /> }} /></p>
      </Section>

      <Section id="cg-safe" title={t('guidelines.safe.title')}>
        <List items={[
          t('guidelines.safe.l1'),
          t('guidelines.safe.l2'),
          t('guidelines.safe.l3'),
        ]} />
        <p>{t('guidelines.safe.p1')}</p>
      </Section>

      <Section id="cg-respect" title={t('guidelines.respect.title')}>
        <List items={[
          t('guidelines.respect.l1'),
          t('guidelines.respect.l2'),
          t('guidelines.respect.l3'),
          t('guidelines.respect.l4'),
          t('guidelines.respect.l5'),
        ]} />
      </Section>

      <Section id="cg-honest" title={t('guidelines.honest.title')}>
        <List items={[
          t('guidelines.honest.l1'),
          t('guidelines.honest.l2'),
          t('guidelines.honest.l3'),
          t('guidelines.honest.l4'),
        ]} />
        <p>{t('guidelines.honest.p1')}</p>
      </Section>

      <Section id="cg-trade" title={t('guidelines.trade.title')}>
        <p>{t('guidelines.trade.p1')}</p>
        <List items={[
          t('guidelines.trade.l1'),
          t('guidelines.trade.l2'),
          t('guidelines.trade.l3'),
          t('guidelines.trade.l4'),
          t('guidelines.trade.l5'),
          t('guidelines.trade.l6'),
          t('guidelines.trade.l7'),
          t('guidelines.trade.l8'),
          t('guidelines.trade.l9'),
        ]} />
        <p>{t('guidelines.trade.p2')}</p>
        <p><Trans i18nKey="guidelines.trade.p3" components={{ b: <strong /> }} /></p>
      </Section>

      <Section id="cg-integrity" title={t('guidelines.integrity.title')}>
        <List items={[
          t('guidelines.integrity.l1'),
          t('guidelines.integrity.l2'),
          t('guidelines.integrity.l3'),
          t('guidelines.integrity.l4'),
          t('guidelines.integrity.l5'),
        ]} />
      </Section>

      <Section id="cg-enforce" title={t('guidelines.enforce.title')}>
        <List items={[
          t('guidelines.enforce.l1'),
          t('guidelines.enforce.l2'),
          t('guidelines.enforce.l3'),
          t('guidelines.enforce.l4'),
          t('guidelines.enforce.l5'),
          t('guidelines.enforce.l6'),
        ]} />
      </Section>

      <Section id="cg-appeal" title={t('guidelines.appeal.title')}>
        <p><Trans i18nKey="guidelines.appeal.p1" values={{ days: APPEAL_WINDOW_DAYS }} components={{ a: <Link href="/account/standing" className="text-primary hover:underline" /> }} /></p>
        <p><Trans i18nKey="guidelines.appeal.p2" components={{ a: <Link href="/appeal" className="text-primary hover:underline" /> }} /></p>
        <p><Trans i18nKey="guidelines.appeal.p3" values={{ reply: APPEAL_REPLY_DAYS, email: CONTACT_EMAIL }} components={{ mail: appealLink }} /></p>
      </Section>

      <Section id="cg-report" title={t('guidelines.report.title')}>
        <p>{t('guidelines.report.p1', { email: CONTACT_EMAIL })}</p>
      </Section>
    </div>
  );
}

/** Standalone page: /community-guidelines. */
export default function CommunityGuidelinesPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pb-10 pt-4">
      <div className="rounded-2xl bg-inverse p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
            <BookOpen className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">{t('guidelines.title')}</h1>
            <p className="text-xs text-white/70">{LEGAL_NAME} · {LEGAL_ADDRESS} · {t('guidelines.updated', { date: POLICY_DATES.guidelines })}</p>
          </div>
        </div>
      </div>
      <CommunityGuidelinesContent />
      <p className="text-center text-xs text-muted-foreground">
        <Trans i18nKey="guidelines.other" components={{ a: <Link href="/service-agreement" className="text-primary hover:underline" /> }} />
      </p>
    </div>
  );
}
