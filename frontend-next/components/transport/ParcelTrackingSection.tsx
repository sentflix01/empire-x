'use client';
/**
 * ParcelTrackingSection — "Track your delivery" on a courier or cargo website
 * (Transport & Logistics audit F-003; flag parcel_tracking). Builder A. The
 * visitor types the number from their receipt and goes to /track/REF.
 */
import React from 'react';
import { PackageSearch } from 'lucide-react';
import { themeTextStyle } from '@/lib/contrast';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { TrackForm } from './TrackParcel';

export default function ParcelTrackingSection({ sectionIndex, title, description, themeColor }: { sectionIndex: number; title: string; description?: string; themeColor: string }) {
  const on = useFeatureFlag('parcel-tracking', true);
  if (!on) return null;
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10" data-testid="parcel-tracking-section">
      <div className="flex items-center gap-2 mb-2">
        <PackageSearch className="biz-text w-5 h-5 shrink-0" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />
        <h2 className="font-display text-lg font-bold">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground mb-3">{description}</p>}
      <TrackForm compact />
    </div>
  );
}
