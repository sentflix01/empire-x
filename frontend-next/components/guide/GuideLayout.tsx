/**
 * GuideLayout — the frame of the "Rules for your website" pages (owner
 * decision 29 Nov 2026). Public, server-rendered, readable before sign-in.
 */
import React from 'react';
import Link from 'next/link';
import { GUIDE_STATUS, GUIDE_UPDATED, NOT_LEGAL_ADVICE } from '@/lib/sellerGuide';

export default function GuideLayout({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-2xl space-y-6 px-4 py-8 outline-none">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/guide" className="underline-offset-2 hover:underline">Rules for your website</Link>
      </nav>
      <header className="space-y-2">
        <h1 data-page-guide="rules-heading" className="font-display text-2xl font-bold">{title}</h1>
        <p className="inline-block rounded-full bg-warning-subtle px-3 py-1 text-xs font-semibold text-warning" data-testid="guide-status">{GUIDE_STATUS} · updated {GUIDE_UPDATED}</p>
      </header>
      {children}
      <footer className="space-y-2 border-t border-border/50 pt-4 text-sm text-muted-foreground">
        <p>{NOT_LEGAL_ADVICE}</p>
        <p>See also the <Link href="/service-agreement" className="text-primary underline">Service Agreement</Link> and the <Link href="/privacy" className="text-primary underline">Privacy Policy</Link>.</p>
      </footer>
    </main>
  );
}
