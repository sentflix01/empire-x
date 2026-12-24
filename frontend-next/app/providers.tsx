'use client';

/**
 * providers.tsx — All client-side context providers in one place.
 *
 * In Next.js App Router, context providers must be in a 'use client' component.
 * This file wraps all providers so the root layout stays a Server Component.
 */
import React, { useState } from 'react';
import { ThemeProvider } from 'next-themes';
import { QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { clearOnViewerChange, makeQueryClient } from '@/lib/query-client';
import { AuthProvider } from '@/lib/AuthContext';
import { CartProvider } from '@/lib/CartContext';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as SonnerToaster } from '@/components/ui/sonner';
import dynamic from 'next/dynamic';
// Loaded after the page is interactive: neither is needed for the first paint,
// and together they were about 60 KB of compressed script on every page (F-045).
const AiAssistant = dynamic(() => import('@/components/AiAssistant'), { ssr: false });
const PageGuide = dynamic(() => import('@/components/PageGuide'), { ssr: false });
import GlobalErrorReporter from '@/components/GlobalErrorReporter';
import SplashScreen from '@/components/brand/SplashScreen';
import NavigationProgress from '@/components/NavigationProgress';
import DeferredMount from '@/components/DeferredMount';
import ServiceWorkerRegistrar from '@/components/pwa/ServiceWorkerRegistrar';
import AgeGate from '@/components/auth/AgeGate';
import StepUpDialog from '@/components/auth/StepUpDialog';
import ConfirmHost from '@/components/ui/ConfirmHost';
// Initialize i18n — must be imported here so it runs before any component renders
import i18n, { applySavedLanguage } from '@/lib/i18n';

export default function Providers({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  // useState ensures the QueryClient is created once per component instance
  // and not recreated on every render
  const [queryClient] = useState(() => makeQueryClient());

  // Nothing one person loaded may be shown to the next one (sign-out, account switch).
  React.useEffect(() => clearOnViewerChange(queryClient), [queryClient]);

  // The saved language is applied after hydration, so the first render matches the server's English.
  React.useEffect(() => { void applySavedLanguage(); }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem nonce={nonce}>
        <AuthProvider>
          {/* SplashScreen reads isLoadingAuth from AuthProvider and dismisses
              itself once auth resolves and the video finishes playing. */}
          <SplashScreen />
          {/* NavigationProgress shows a thin top bar on every route transition */}
          <React.Suspense fallback={null}>
            <NavigationProgress />
          </React.Suspense>
          <CartProvider>
            <QueryClientProvider client={queryClient}>
              {/* Global error reporter — captures window.onerror + unhandledrejection */}
              {/* Reports to DevOps Live Error Feed in real time */}
              <GlobalErrorReporter />
              <ServiceWorkerRegistrar />
              {/* Minimum age 18 (decision 2026-12-09): the age screens replace the page when needed. */}
              <AgeGate>{children}</AgeGate>
              {/* "Confirm it's you" before money moves (audit NB-315, NB-575; lib/stepUp.ts). */}
              <StepUpDialog />
              {/* Confirmations and text prompts in place of window.confirm/prompt/alert (audit NB-331; lib/confirmAction.ts). */}
              <ConfirmHost />
              <DeferredMount>
                <AiAssistant />
                <PageGuide />
              </DeferredMount>
              <Toaster />
              {/* Views call toast() from 'sonner'; without this container none of those messages appear. */}
              <SonnerToaster richColors closeButton />
            </QueryClientProvider>
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}
