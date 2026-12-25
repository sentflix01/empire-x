'use client';
/**
 * Website sections added on the owner's go of 23 Dec 2026 ("Keep all 12",
 * DECISIONS 2026-12-24): Text & photo, Good to know, Latest news, Table or size
 * guide, Downloads, Countdown, Compare, Our journey and Payment plan. Drawn by
 * SectionRenderer on the published site and in Studio's preview.
 */
import React, { useEffect, useId, useState } from 'react';
import {
  Accessibility, Baby, Banknote, Check, CigaretteOff, Download, FileText, Info, Languages, Moon, ParkingCircle, PawPrint, Snowflake,
  Toilet, UtensilsCrossed, Wifi, X, type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SafeImage from '@/components/ui/SafeImage';
import CardList from '@/components/showroom/CardList';
import client from '@/lib/api/client';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText, themeTextStyle } from '@/lib/contrast';
import { daysUntil } from '@/lib/countdown';
import type { GoodToKnowKind } from '@/lib/goodToKnow';
import { formatAmount } from '@/lib/money';
import { MAX_PRICE, paymentPlan, planRules } from '@/lib/paymentPlan';
import { safeHref, siteFile } from '@/lib/siteFiles';

interface Props {
  s: Record<string, any>;
  sectionIndex: number;
  themeColor: string;
  /** Studio's preview or the owner on their own site. */
  ownerView: boolean;
  preview: boolean;
  showroomId: string | null;
  ctaTarget: string | null;
}

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const rows = (v: unknown): Array<Record<string, unknown>> => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const H2 = 'font-display text-lg font-bold mb-4';

function Shell({ index, tinted, children }: { index: number; tinted?: boolean; children: React.ReactNode }) {
  return <div id={`section-${index}`} className={`px-5 py-10 ${tinted ? 'bg-secondary/20' : ''}`}>{children}</div>;
}

function FreeText({ s, sectionIndex, themeColor, ctaTarget }: Props) {
  const link = safeHref(s.freeLink);
  const href = link ?? ctaTarget;
  return (
    <Shell index={sectionIndex}>
      {str(s.freeTitle) && <h2 className={H2}>{s.freeTitle}</h2>}
      {str(s.freePhoto) && <SafeImage fill={false} width={1200} height={750} loading="lazy" src={s.freePhoto} alt="" className="mb-4 max-h-96 w-full rounded-xl object-cover" />}
      {str(s.freeText) && <p className="max-w-prose whitespace-pre-line text-sm text-muted-foreground">{s.freeText}</p>}
      {str(s.freeBtn) && href && (
        <a href={href} {...(link ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="mt-4 inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{s.freeBtn}</a>
      )}
    </Shell>
  );
}

const FACT_ICONS: Record<GoodToKnowKind, LucideIcon> = {
  parking: ParkingCircle, wifi: Wifi, access: Accessibility, languages: Languages, family: Baby, pets: PawPrint, payment: Banknote,
  toilet: Toilet, cooling: Snowflake, prayer: Moon, smoking: CigaretteOff, food: UtensilsCrossed,
};

function GoodToKnow({ s, sectionIndex, themeColor }: Props) {
  const { t } = useTranslation();
  return (
    <Shell index={sectionIndex} tinted>
      <h2 className={H2}>{str(s.goodTitle) || t('site.extra.goodToKnow')}</h2>
      <CardList as="ul" className="grid gap-3 sm:grid-cols-2">
        {rows(s.goodFacts).filter((f) => str(f.name) || str(f.detail)).map((f, i) => {
          const Icon = FACT_ICONS[f.kind as GoodToKnowKind] ?? Info;
          return (
            <li key={i} className="flex items-start gap-3 rounded-xl border border-border/40 bg-card p-4">
              <Icon className="biz-text mt-0.5 h-5 w-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{str(f.name)}</p>
                {str(f.detail) && <p className="mt-0.5 text-xs text-muted-foreground">{str(f.detail)}</p>}
              </div>
            </li>
          );
        })}
      </CardList>
    </Shell>
  );
}

interface NewsPost { id: string; content: string; image_url?: string | null; created_at: string; showroom_id?: string | null; post_type?: string }

/** Studio's preview: the owner's own posts, as visitors would see them after publishing. */
function useNews(showroomId: string | null, preview: boolean, userId?: string): NewsPost[] | null {
  const [posts, setPosts] = useState<NewsPost[] | null>(null);
  useEffect(() => {
    let gone = false;
    const url = preview ? (userId ? `/api/posts?author_id=${encodeURIComponent(userId)}&limit=15` : null)
      : showroomId ? `/api/showrooms/${encodeURIComponent(showroomId)}/news` : null;
    if (!url) { setPosts([]); return undefined; }
    client.get(url).then(({ data }) => {
      const list: NewsPost[] = Array.isArray(data?.posts) ? data.posts : [];
      if (!gone) setPosts((preview ? list.filter((p) => !p.showroom_id && p.post_type !== 'poll').sort((a, b) => b.created_at.localeCompare(a.created_at)) : list).slice(0, 3));
    }).catch(() => { if (!gone) setPosts([]); });
    return () => { gone = true; };
  }, [showroomId, preview, userId]);
  return posts;
}

function LatestNews({ s, sectionIndex, ownerView, preview, showroomId }: Props) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const posts = useNews(showroomId, preview, user?.id);
  if (!ownerView && !posts?.length) return null;
  return (
    <Shell index={sectionIndex}>
      <h2 className={H2}>{str(s.latestTitle) || t('site.extra.latestNews')}</h2>
      {ownerView && <p className="mb-3 rounded-lg bg-primary-subtle px-3 py-2 text-xs text-primary-subtle-foreground">{t('site.extra.newsPublic')}</p>}
      {posts === null ? <p role="status" className="text-sm text-muted-foreground">{t('site.loading')}</p>
        : posts.length === 0 ? <p className="text-sm text-muted-foreground">{t('site.extra.newsEmpty')}</p> : (
          <CardList as="ul" className="grid gap-3 sm:grid-cols-3">
            {posts.map((p) => (
              <li key={p.id} className="overflow-hidden rounded-xl border border-border/40 bg-card">
                {p.image_url && <SafeImage data-card-photo="" fill={false} width={800} height={600} loading="lazy" src={p.image_url} alt="" className="aspect-[4/3] w-full object-cover" />}
                <div className="p-4">
                  <time dateTime={p.created_at} className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString(i18n?.language, { day: 'numeric', month: 'long', year: 'numeric' })}</time>
                  <p className="mt-1 whitespace-pre-line break-words text-sm">{p.content}</p>
                </div>
              </li>
            ))}
          </CardList>
        )}
    </Shell>
  );
}

/** A table that scrolls sideways inside its own box on a phone, by touch or keyboard. */
function TableBox({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto rounded-xl border border-border/40 bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  );
}
const TH = 'px-3 py-2.5 text-xs font-semibold';
const TD = 'border-t border-border/40 px-3 py-2.5';

function InfoTable({ s, sectionIndex }: Props) {
  const { t } = useTranslation();
  const list = rows(s.tableRows);
  // A column shows when it has a heading or any cell.
  const cols = [1, 2, 3, 4, 5].filter((n) => str(s[`tableCol${n}`]) || list.some((r) => str(r[`c${n}`])));
  const title = str(s.tableTitle) || t('site.extra.table');
  return (
    <Shell index={sectionIndex} tinted>
      <h2 className={H2}>{title}</h2>
      {str(s.tableNote) && <p className="-mt-2 mb-4 whitespace-pre-line text-sm text-muted-foreground">{s.tableNote}</p>}
      {cols.length > 0 && (
        <TableBox label={title}>
          {cols.some((n) => str(s[`tableCol${n}`])) && <thead className="bg-secondary/50"><tr>{cols.map((n) => <th key={n} scope="col" className={TH}>{str(s[`tableCol${n}`])}</th>)}</tr></thead>}
          <tbody>{list.map((r, i) => <tr key={i}>{cols.map((n) => <td key={n} className={TD}>{str(r[`c${n}`])}</td>)}</tr>)}</tbody>
        </TableBox>
      )}
    </Shell>
  );
}

const YES = /^(yes|✓|✔|አዎ|አዎን)$/i;
const NO = /^(no|✗|✘|x|-|–|የለም|አይ)$/i;

function CompareCell({ value }: { value: string }) {
  if (YES.test(value)) return <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-success" aria-hidden="true" /><span>{value}</span></span>;
  if (NO.test(value)) return <span className="inline-flex items-center gap-1.5 text-muted-foreground"><X className="h-4 w-4" aria-hidden="true" /><span>{value}</span></span>;
  return <>{value}</>;
}

function Compare({ s, sectionIndex, themeColor }: Props) {
  const { t } = useTranslation();
  const list = rows(s.compareRows);
  const cell = (n: number) => 'abc'[n - 1];
  const cols = [1, 2, 3].filter((n) => str(s[`compareName${n}`]) || str(s[`comparePrice${n}`]) || list.some((r) => str(r[cell(n)])));
  const title = str(s.compareTitle) || t('site.extra.compare');
  return (
    <Shell index={sectionIndex}>
      <h2 className={H2}>{title}</h2>
      {cols.length > 0 && (
        <TableBox label={title}>
          <thead className="bg-secondary/50">
            <tr><td className={TH} />{cols.map((n) => <th key={n} scope="col" className="px-3 py-2.5 text-sm font-bold">{str(s[`compareName${n}`])}</th>)}</tr>
          </thead>
          <tbody>
            {cols.some((n) => str(s[`comparePrice${n}`])) && (
              <tr><th scope="row" className={`${TD} text-xs font-semibold`}>{t('site.extra.price')}</th>
                {cols.map((n) => <td key={n} className={`${TD} biz-text font-bold`} style={{ ...themeTextStyle(themeColor) }}>{str(s[`comparePrice${n}`])}</td>)}</tr>
            )}
            {list.map((r, i) => (
              <tr key={i}><th scope="row" className={`${TD} text-xs font-semibold`}>{str(r.name)}</th>{cols.map((n) => <td key={n} className={TD}><CompareCell value={str(r[cell(n)])} /></td>)}</tr>
            ))}
          </tbody>
        </TableBox>
      )}
    </Shell>
  );
}

function Downloads({ s, sectionIndex, themeColor, ownerView }: Props) {
  const { t } = useTranslation();
  const list = rows(s.files).map((f) => ({ f, file: siteFile(f.file) })).filter(({ f, file }) => file || (ownerView && (str(f.name) || str(f.note))));
  if (!list.length && !ownerView) return null;
  return (
    <Shell index={sectionIndex} tinted>
      <h2 className={H2}>{str(s.filesTitle) || t('site.extra.downloads')}</h2>
      <ul className="space-y-2">
        {list.map(({ f, file }, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-border/40 bg-card p-4">
            <FileText className="biz-text h-6 w-6 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold">{str(f.name) || t('site.extra.file')}</p>
              {str(f.note) && <p className="text-xs text-muted-foreground">{str(f.note)}</p>}
            </div>
            {file ? (
              <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-semibold hover:bg-secondary">
                <Download className="h-4 w-4" aria-hidden="true" />{t('site.extra.open')}{file.kind && ` ${file.kind}`}
                <span className="sr-only">{`: ${str(f.name) || t('site.extra.file')} (${t('site.extra.newTab')})`}</span>
              </a>
            ) : <span className="text-xs text-muted-foreground">{t('site.extra.noFile')}</span>}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function Countdown({ s, sectionIndex, themeColor, ownerView }: Props) {
  const { t, i18n } = useTranslation();
  // Set after the page mounts, so a cached page and the browser's first drawing are the same.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const days = now ? daysUntil(s.countDate, now) : null;
  const past = days !== null && days < 0;
  const done = str(s.countDone);
  if (!ownerView && now && (days === null || (past && !done))) return null;
  return (
    <Shell index={sectionIndex}>
      <div className="rounded-2xl border-2 p-5 text-center" style={{ borderColor: themeColor }}>
        {past && ownerView && <p role="status" className="mb-3 rounded-lg bg-primary-subtle px-3 py-2 text-xs text-primary-subtle-foreground">{done ? t('site.extra.countPastWords') : t('site.extra.countPast')}</p>}
        <h2 className="font-display text-lg font-bold">{(past && done) || str(s.countTitle) || t('site.extra.countdown')}</h2>
        {str(s.countDesc) && !(past && done) && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{s.countDesc}</p>}
        {days !== null && !past && (
          <p className="mt-3" data-testid="countdown-days">
            {days > 0 && <span className="biz-text block font-display text-4xl font-bold tabular-nums" style={{ ...themeTextStyle(themeColor) }}>{days}</span>}
            <span className="text-sm font-semibold">{days === 0 ? t('site.extra.today') : t('site.extra.daysLeft', { count: days })}</span>
          </p>
        )}
        {days !== null && !past && (
          <time dateTime={s.countDate} className="mt-1 block text-xs text-muted-foreground">
            {new Date(`${s.countDate}T12:00:00Z`).toLocaleDateString(i18n?.language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
          </time>
        )}
        {ownerView && now && days === null && <p className="mt-3 text-sm text-muted-foreground">{t('site.extra.countNoDate')}</p>}
      </div>
    </Shell>
  );
}

function Journey({ s, sectionIndex, themeColor }: Props) {
  const { t } = useTranslation();
  return (
    <Shell index={sectionIndex}>
      <h2 className={H2}>{str(s.journeyTitle) || t('site.extra.journey')}</h2>
      <ol className="ml-1.5 space-y-6 border-l-2 border-border">
        {rows(s.journey).filter((m) => ['year', 'title', 'desc', 'photo'].some((k) => str(m[k]))).map((m, i) => (
          <li key={i} className="relative pl-6">
            <span aria-hidden="true" className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full" style={{ backgroundColor: themeColor }} />
            {str(m.year) && <p className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{str(m.year)}</p>}
            {str(m.title) && <h3 className="text-sm font-semibold">{str(m.title)}</h3>}
            {str(m.desc) && <p className="mt-1 max-w-prose whitespace-pre-line text-sm text-muted-foreground">{str(m.desc)}</p>}
            {str(m.photo) && <SafeImage fill={false} width={800} height={600} loading="lazy" src={str(m.photo)} alt={str(m.title)} className="mt-2 max-h-64 w-full max-w-md rounded-lg object-cover" />}
          </li>
        ))}
      </ol>
    </Shell>
  );
}

function PaymentPlan({ s, sectionIndex, ownerView }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const rules = planRules(s);
  const [typed, setTyped] = useState<{ price?: string; deposit?: number; months?: number }>({});
  const price = typed.price !== undefined ? Math.min(MAX_PRICE, Number(typed.price.replace(/[^\d.]/g, '')) || 0) : rules.price;
  const deposit = Math.max(rules.minDeposit, typed.deposit ?? rules.minDeposit);
  const months = Math.min(rules.maxMonths, typed.months ?? rules.maxMonths);
  const plan = paymentPlan(price, deposit, months, rules.extra);
  const money = (n: number) => `${formatAmount(n)} ${rules.currency}`;
  // Without the owner's price or time there is no plan to work out.
  if (!ownerView && (!rules.price || !str(s.ppMonths))) return null;
  const line = (label: string, value: string, strong = false) => (
    <div className="flex items-baseline justify-between gap-4 border-t border-border/40 py-2 text-sm"><dt>{label}</dt><dd className={`whitespace-nowrap ${strong ? 'text-lg font-bold' : 'font-semibold'}`}>{value}</dd></div>
  );
  return (
    <Shell index={sectionIndex} tinted>
      <h2 className={H2}>{str(s.ppTitle) || t('site.extra.payPlan')}</h2>
      {str(s.ppDesc) && <p className="-mt-2 mb-4 whitespace-pre-line text-sm text-muted-foreground">{s.ppDesc}</p>}
      <div className="max-w-md rounded-xl border border-border/40 bg-card p-4">
        <label htmlFor={`${id}-p`} className="text-sm font-semibold">{t('site.extra.planPrice', { currency: rules.currency })}</label>
        <input id={`${id}-p`} inputMode="decimal" maxLength={18} value={typed.price ?? (rules.price ? formatAmount(rules.price) : '')} onChange={(e) => setTyped({ ...typed, price: e.target.value })}
          className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm" />
        <label htmlFor={`${id}-d`} className="mt-4 block text-sm font-semibold">{t('site.extra.planDeposit', { percent: deposit })}</label>
        <input id={`${id}-d`} type="range" min={rules.minDeposit} max={90} step={1} value={deposit} aria-valuetext={`${deposit}%`} onChange={(e) => setTyped({ ...typed, deposit: Number(e.target.value) })} className="h-11 w-full accent-primary" />
        <label htmlFor={`${id}-m`} className="mt-2 block text-sm font-semibold">{t('site.extra.planMonths', { count: months })}</label>
        <input id={`${id}-m`} type="range" min={1} max={rules.maxMonths} step={1} value={months} aria-valuetext={t('site.extra.planMonths', { count: months })} onChange={(e) => setTyped({ ...typed, months: Number(e.target.value) })} className="h-11 w-full accent-primary" />
        <dl className="mt-2" aria-live="polite" data-testid="plan-result">
          {line(t('site.extra.planFirst'), money(plan.deposit))}
          {line(t('site.extra.planMonthly'), money(plan.monthly), true)}
          {plan.extra > 0 && line(t('site.extra.planExtra', { percent: rules.extra }), money(plan.extra))}
          {line(t('site.extra.planTotal'), money(plan.total))}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">{t('site.extra.planNote')}</p>
      </div>
    </Shell>
  );
}

const SECTIONS: Record<string, (p: Props) => React.ReactNode> = {
  free_text: FreeText, good_to_know: GoodToKnow, latest_news: LatestNews, info_table: InfoTable, downloads: Downloads,
  countdown: Countdown, compare: Compare, journey: Journey, payment_plan: PaymentPlan,
};
export const isExtraSection = (type: unknown): boolean => Object.prototype.hasOwnProperty.call(SECTIONS, String(type));

export default function ExtraSection(props: Props): React.ReactElement | null {
  const Section = SECTIONS[String(props.s.type)];
  return Section ? <Section {...props} /> : null;
}
