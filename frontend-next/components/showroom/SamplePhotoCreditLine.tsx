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
import { samplePhotoCredits, type SamplePhotoCredit } from '@/lib/samplePhotoCredit';

const link = 'underline underline-offset-2 hover:text-foreground';

function names(list: SamplePhotoCredit[]) {
  return list.map((c, i) => (
    <React.Fragment key={`${c.name}-${i}`}>
      {i > 0 && (i === list.length - 1 ? ' and ' : ', ')}
      <a className={link} href={c.profileUrl} target="_blank" rel="noopener noreferrer">{c.name}</a>
      {c.license && (
        <> ({c.licenseUrl ? <a className={link} href={c.licenseUrl} target="_blank" rel="license noopener noreferrer">{c.license}</a> : c.license})</>
      )}
    </React.Fragment>
  ));
}

export default function SamplePhotoCreditLine({ urls, className = '' }: { urls: Iterable<unknown>; className?: string }) {
  const credits = samplePhotoCredits(urls);
  if (!credits.length) return null;
  const groups = (['Unsplash', 'Wikimedia Commons', 'Flickr'] as const)
    .map((source) => ({ source, list: credits.filter((c) => c.source === source) }))
    .filter((g) => g.list.length);
  const plainText = `${credits.length > 1 ? 'Photos' : 'Photo'}: ${groups.map((g) =>
    `${g.list.map((c) => c.name + (c.license ? ` (${c.license})` : '')).join(', ')} on ${g.source}`).join('; ')}`;
  return (
    <p data-testid="sample-photo-credits" title={plainText} className={`text-muted-foreground ${className}`}>
      {credits.length > 1 ? 'Photos' : 'Photo'}:{' '}
      {groups.map((g, i) => (
        <React.Fragment key={g.source}>
          {i > 0 && '; '}
          {names(g.list)} on{' '}
          <a className={link} href={g.list[0].sourceUrl} target="_blank" rel="noopener noreferrer">{g.source}</a>
        </React.Fragment>
      ))}
      .
    </p>
  );
}
