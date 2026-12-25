'use client';
import React from 'react';
import SafeImage from '@/components/ui/SafeImage';
import { BACKGROUND_CLASS, type SectionBackgroundChoice } from '@/lib/sectionBackground';

/**
 * Draws a section on the background its owner chose. Over a photo the section
 * sits on a solid panel, so its words are readable whatever the photo shows.
 * app/globals.css ([data-section-bg]) takes away the section's own tint and
 * hides the band when the section draws nothing.
 */
export default function SectionBackground({ choice, children }: { choice: SectionBackgroundChoice; children: React.ReactNode }) {
  if (choice.kind !== 'photo') {
    return <div data-section-bg={choice.kind} className={BACKGROUND_CLASS[choice.kind]}>{children}</div>;
  }
  return (
    <div data-section-bg="photo" className="relative overflow-hidden px-3 py-10 sm:px-8 sm:py-14">
      <SafeImage src={choice.photo} alt="" sizes="100vw" loading="lazy" className="object-cover" />
      <div data-section-panel className="relative overflow-hidden rounded-2xl bg-card shadow-lg">{children}</div>
    </div>
  );
}
