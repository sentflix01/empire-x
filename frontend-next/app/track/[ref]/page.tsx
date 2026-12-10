import type { Metadata } from 'next';
import TrackParcel from '@/components/transport/TrackParcel';

// A tracking number is a private key: never indexed or previewed.
export const metadata: Metadata = {
  title: 'Track a delivery',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  let raw = ref;
  try { raw = decodeURIComponent(ref); } catch { /* keep as typed */ }
  return <TrackParcel refParam={raw.slice(0, 20)} />;
}
