'use client';
/**
 * Reports a sample of Core Web Vitals (LCP, INP, CLS, FCP, TTFB) from real
 * page loads to the backend (audit NB-334). See lib/webVitals.ts.
 */
import { useEffect } from 'react';
import { useReportWebVitals } from 'next/web-vitals';
import { createVitalsReporter, vitalsSampleRate } from '@/lib/webVitals';

const reporter = createVitalsReporter({
  sampleRate: vitalsSampleRate(process.env.NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE, process.env.NODE_ENV === 'production'),
});

// A stable function, so Next does not report the same metric twice.
const onMetric: Parameters<typeof useReportWebVitals>[0] = (metric) => {
  reporter.report(metric, window.location.pathname);
};

export default function WebVitals() {
  useReportWebVitals(onMetric);
  useEffect(() => {
    if (!reporter.sampled) return;
    const onHide = () => { if (document.visibilityState === 'hidden') reporter.flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', reporter.flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', reporter.flush);
    };
  }, []);
  return null;
}
