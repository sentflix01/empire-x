'use client';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, FileText, Globe, MessageCircle, RotateCcw, Send } from 'lucide-react';
import { formatTime, isOpenNow, todayIndex, type DayHours } from '@/lib/openingHours';
import { getPublicDetails, SOCIAL_NAMES, SOCIAL_NETWORKS, type BusinessDetails } from '@/lib/businessDetails';

const ROW = 'flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium';

/**
 * What a business tells its customers on its profile: contact links, opening
 * hours, legal details and the return policy. The owner sees what customers
 * see. Shows nothing while everything is empty.
 */
export default function BusinessDetailsCard({ businessId, hours }: { businessId: string; hours: DayHours[] | null }) {
  const { t, i18n } = useTranslation();
  const [loaded, setLoaded] = useState<BusinessDetails | null>(null);
  useEffect(() => {
    let current = true;
    getPublicDetails(businessId).catch(() => ({} as BusinessDetails)).then((data) => { if (current) setLoaded(data ?? {}); });
    return () => { current = false; };
  }, [businessId]);
  // The clock needs the browser too, so nothing shows before the details arrive.
  if (!loaded) return null;
  const d = loaded;

  const links = [
    d.whatsapp && { label: 'WhatsApp', href: `https://wa.me/${d.whatsapp.replace(/\D/g, '')}`, Icon: MessageCircle },
    d.telegram && { label: 'Telegram', href: `https://t.me/${d.telegram}`, Icon: Send },
    d.website && { label: t('businessForm.details.website'), href: d.website, Icon: Globe },
    ...SOCIAL_NETWORKS.map((n) => d.social_links?.[n] && { label: SOCIAL_NAMES[n], href: d.social_links[n], Icon: Globe }),
  ].filter((link) => !!link);
  const until = d.license_valid_until && new Date(`${d.license_valid_until}T12:00:00Z`).toLocaleDateString(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const legal = ([
    ['businessForm.details.sellerKind', d.seller_kind && t(`businessDetails.${d.seller_kind}`)],
    ['businessForm.details.legalName', d.legal_name],
    ['businessForm.details.managerName', d.manager_name],
    ['businessForm.details.registrationNumber', d.registration_number],
    ['businessForm.details.licenseNumber', d.license_number],
    ['businessForm.details.licenseIssuer', d.license_issuer],
    ['businessForm.details.licenseValidUntil', until],
  ] as const).filter(([, value]) => value);
  if (!links.length && !hours && !legal.length && !d.return_policy) return null;

  const today = todayIndex();
  const times = (day: DayHours) => (day.open ? `${formatTime(day.from)} – ${formatTime(day.to)}` : t('site.hours.closed'));
  return (
    <section aria-label={t('businessDetails.title')} data-testid="business-details" className="mb-4 rounded-2xl border border-border/50 bg-card px-4 py-3">
      {links.length > 0 && (
        <ul className="flex flex-wrap gap-2 py-1">
          {links.map(({ label, href, Icon }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3 text-sm hover:bg-secondary">
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {hours && (
        <details>
          <summary className={ROW}>
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={isOpenNow(hours) ? 'text-success' : 'text-muted-foreground'}>{t(isOpenNow(hours) ? 'site.hours.openNow' : 'site.hours.closedNow')}</span>
            <span className="font-normal text-muted-foreground">{times(hours[today])}</span>
          </summary>
          <dl className="max-w-xs space-y-1 pb-2 ps-6 text-sm">
            {hours.map((day, i) => (
              <div key={day.day} className={`flex justify-between gap-4 ${i === today ? 'font-semibold' : ''}`}>
                <dt>{t(`studio.day.${day.day.toLowerCase()}`, { defaultValue: day.day })}</dt><dd>{times(day)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {legal.length > 0 && (
        <details>
          <summary className={ROW}>
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('businessDetails.legal')}
            {d.license_expired && <span className="rounded-full bg-warning-subtle px-2 py-0.5 text-xs text-warning-subtle-foreground">{t('businessDetails.expired')}</span>}
          </summary>
          <div className="pb-2 ps-6 text-sm">
            <p className="mb-2 text-xs text-muted-foreground">{t('businessDetails.byOwner')}</p>
            <dl className="space-y-1">
              {legal.map(([key, value]) => (
                <div key={key} className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-muted-foreground">{t(key)}</dt>
                  <dd className="break-words font-medium">{value}{key.endsWith('ValidUntil') && d.license_expired ? ` (${t('businessDetails.expired')})` : ''}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      )}
      {d.return_policy && (
        <details>
          <summary className={ROW}><RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('businessForm.details.returnPolicy')}</summary>
          <p className="whitespace-pre-line break-words pb-2 ps-6 text-sm text-muted-foreground">{d.return_policy}</p>
        </details>
      )}
    </section>
  );
}
