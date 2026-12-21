import type { Metadata } from 'next';
import { TrackForm, TrackTitle } from '@/components/transport/TrackParcel';

export const metadata: Metadata = {
  title: 'Track a delivery',
  description: 'Enter the tracking number the business gave you to see where your delivery is.',
};

/** Enter a tracking number (Transport & Logistics audit F-003). */
export default function Page() {
  return (
    <main className="mx-auto max-w-md px-4 py-10 space-y-6">
      <TrackTitle />
      <TrackForm />
    </main>
  );
}
