'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import type { ProfileBusinessRecord } from '@/components/profile/BusinessProfile';
import BusinessDetailsCard from '@/components/profile/BusinessDetailsCard';
import BusinessReviews from '@/components/business/BusinessReviews';
import Rewards, { rewardsOf } from '@/components/business/Rewards';
import SafeImage from '@/components/ui/SafeImage';
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import { fillForWhiteText } from '@/lib/contrast';
import { parseBusinessHours } from '@/lib/openingHours';

interface BusinessAboutProps {
  businesses: ProfileBusinessRecord[];
  ownerId: string;
  /** The business chosen in the header: open at first, and when it changes. */
  selectedId: string;
  isOwner: boolean;
  isAdmin: boolean;
  /** A note for the owner under the name, for example "Only you can see this". */
  note?: (businessId: string) => React.ReactNode;
  /** "See full page" was tapped: the page is on this same screen, under Posts. */
  onOpenPage?: () => void;
}

/** Each business with its own contact, hours, legal details, policy and reviews. One is open at a time, and only that one is loaded. */
export default function BusinessAbout({ businesses, ownerId, selectedId, isOwner, isAdmin, note, onOpenPage }: BusinessAboutProps) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(selectedId);
  useEffect(() => setOpenId(selectedId), [selectedId]);

  return (
    <ul className="space-y-3">
      {businesses.map((business) => {
        const { id } = business;
        const open = openId === id;
        const panel = `business-about-${id || 'older'}`;
        // A website without a business record has no details or reviews of its own.
        const recordId = id && !id.startsWith('showroom-') ? id : null;
        const contacts = [
          business.business_address && { Icon: MapPin, text: business.business_address },
          business.business_contact_phone && { Icon: Phone, text: business.business_contact_phone, href: `tel:${business.business_contact_phone}` },
          business.business_contact_email && { Icon: Mail, text: business.business_contact_email, href: `mailto:${business.business_contact_email}` },
        ].filter((c) => !!c);
        return (
          <li key={id} className="overflow-hidden rounded-2xl border border-border/50 bg-card">
            <h2>
              <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpenId(open ? null : id)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start hover:bg-secondary/50">
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm font-bold text-white"
                  style={{ backgroundColor: fillForWhiteText(business.business_theme_color || '#2563EB') }}>
                  <SafeImage src={business.business_logo_url} alt="" sizes="36px" className="object-cover" fallback={business.business_name?.charAt(0) || 'B'} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{business.business_name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{businessTypeLabel(business, t)}</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </h2>
            <div id={panel} hidden={!open}>
              {open && (
                <div className="space-y-4 border-t border-border/50 px-4 py-4">
                  {note?.(id)}
                  {business.business_description && <p className="whitespace-pre-line text-sm text-muted-foreground">{business.business_description}</p>}
                  {contacts.length > 0 && (
                    <ul className="space-y-2 text-sm">
                      {contacts.map(({ Icon, text, href }) => (
                        <li key={text} className="flex items-center gap-2">
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                          {href ? <a href={href} className="min-h-6 min-w-0 break-words hover:underline">{text}</a> : <span className="min-w-0 break-words">{text}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {recordId && <Rewards businessId={recordId} earned={rewardsOf(business)} isOwner={isOwner} isAdmin={isAdmin} />}
                  {recordId && <BusinessDetailsCard businessId={recordId} hours={parseBusinessHours(business.business_hours)} />}
                  {recordId && <BusinessReviews businessId={recordId} businessName={business.business_name ?? null} />}
                  {id && (
                    <Link href={`/profile/${ownerId}?view=business&business=${encodeURIComponent(id)}`}
                      onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) onOpenPage?.(); }} className="inline-flex min-h-6 items-center gap-1 text-sm font-medium text-primary hover:underline">
                      {t('profile.seeFullPage')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
