'use client';
/**
 * What a guest (and a search engine) sees of a business on /profile/:ownerId
 * (audit NB-323). The page used to show only "Sign in to view profiles",
 * while the same page was in the sitemap as a public business page. The data
 * comes from the server (lib/sharePreview.ts loadPublicBusinessProfile): only
 * fields the owner made public. Messaging, posts and ordering still need an
 * account, so the view ends with a sign-in prompt.
 */
import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import '@/lib/english/profile';
import { ExternalLink, MapPin, Phone, Star, Store } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { Button } from '@/components/ui/button';
import type { PublicBusinessProfile } from '@/lib/sharePreview';

export default function PublicBusinessView({ business, returnPath }: { business: PublicBusinessProfile; returnPath: string }) {
  const { t } = useTranslation();
  const back = encodeURIComponent(returnPath || '/');
  const kind = business.business_type || business.category;
  return (
    <article className="max-w-2xl mx-auto" aria-labelledby="public-business-name">
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
        <div className="relative h-36 bg-primary-subtle">
          {business.image && (
            <SafeImage src={business.image} alt="" fill className="object-cover" sizes="(max-width: 672px) 100vw, 672px" />
          )}
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-10 mb-3 w-20 h-20 rounded-2xl border-4 border-card bg-card overflow-hidden flex items-center justify-center relative">
            {business.logo
              ? <SafeImage src={business.logo} alt="" fill className="object-cover" sizes="80px" />
              : <Store className="w-8 h-8 text-primary" aria-hidden="true" />}
          </div>
          <h1 id="public-business-name" className="font-display text-2xl font-bold">{business.name}</h1>
          {kind && <p className="text-sm text-muted-foreground mt-0.5">{kind}</p>}
          {business.rating && (
            <p className="mt-2 flex items-center gap-1 text-sm">
              <Star className="w-4 h-4 fill-current text-warning" aria-hidden="true" />
              {t('profile.publicRating', { average: business.rating.average.toFixed(1), count: business.rating.count })}
            </p>
          )}
          {business.description && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{business.description}</p>}
          {(business.address || business.telephone) && (
            <ul className="mt-4 space-y-2 text-sm">
              {business.address && (
                <li className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />{business.address}</li>
              )}
              {business.telephone && (
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <a href={`tel:${business.telephone.replace(/[^+\d]/g, '')}`} className="text-primary underline-offset-2 hover:underline">
                    {t('profile.publicCall', { phone: business.telephone })}
                  </a>
                </li>
              )}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {business.site_path && (
              <Link href={business.site_path}>
                <Button className="rounded-xl min-h-11"><ExternalLink className="w-4 h-4 mr-1.5" aria-hidden="true" />{t('profile.publicVisitWebsite')}</Button>
              </Link>
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-2xl border border-border/50 bg-card p-5 text-center">
        <p className="text-sm text-muted-foreground">{t('profile.publicSignInPrompt')}</p>
        <div className="mt-3 flex gap-3 justify-center">
          <Link href={`/login?return=${back}`}><Button className="rounded-xl min-h-11">{t('shell.signIn')}</Button></Link>
          <Link href={`/register?return=${back}`}><Button variant="outline" className="rounded-xl min-h-11">{t('shell.joinFree')}</Button></Link>
        </div>
      </div>
    </article>
  );
}
