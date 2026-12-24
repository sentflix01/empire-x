'use client';
/**
 * SamplePhotoCreditLine: "Photos: A, B and C on Unsplash; D (CC BY-SA 4.0) on
 * Wikimedia Commons." for the sample photos a view shows (owner, 14 Dec 2026).
 * Used under each template card and at the foot of Studio's website preview,
 * so every place that shows a sample photo credits it (Unsplash API
 * guidelines; CC licences on Commons and Flickr ask for author, licence and source).
 * Renders nothing when no shown photo has a known credit.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/site';
import { tx } from '@/lib/tx';
import { samplePhotoCredits, type SamplePhotoCredit } from '@/lib/samplePhotoCredit';

const link = 'underline underline-offset-2 hover:text-foreground';

function names(list: SamplePhotoCredit[]) {
  return list.map((c, i) => (
    <React.Fragment key={`${c.name}-${i}`}>
      {i > 0 && (i === list.length - 1 ? ` ${tx('site.credit.and', 'and')} ` : ', ')}
      <a className={link} href={c.profileUrl} target="_blank" rel="noopener noreferrer">{c.name}</a>
      {c.license && (
        <> ({c.licenseUrl ? <a className={link} href={c.licenseUrl} target="_blank" rel="license noopener noreferrer">{c.license}</a> : c.license})</>
      )}
    </React.Fragment>
  ));
}

export default function SamplePhotoCreditLine({ urls, className = '' }: { urls: Iterable<unknown>; className?: string }) {
  const { t } = useTranslation();
  const credits = samplePhotoCredits(urls);
  if (!credits.length) return null;
  const groups = (['Unsplash', 'Wikimedia Commons', 'Flickr'] as const)
    .map((source) => ({ source, list: credits.filter((c) => c.source === source) }))
    .filter((g) => g.list.length);
  const lead = credits.length > 1 ? t('site.credit.photos') : t('site.credit.photo');
  const plainText = `${lead}: ${groups.map((g) =>
    t('site.credit.onSource', { names: g.list.map((c) => c.name + (c.license ? ` (${c.license})` : '')).join(', '), source: g.source })).join('; ')}`;
  return (
    <p data-testid="sample-photo-credits" title={plainText} className={`text-muted-foreground ${className}`}>
      {lead}:{' '}
      {groups.map((g, i) => (
        <React.Fragment key={g.source}>
          {i > 0 && '; '}
          {names(g.list)} {t('site.credit.on')}{' '}
          <a className={link} href={g.list[0].sourceUrl} target="_blank" rel="noopener noreferrer">{g.source}</a>
        </React.Fragment>
      ))}
      .
    </p>
  );
}
