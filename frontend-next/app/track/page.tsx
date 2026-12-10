import type { Metadata } from 'next';
import { PackageSearch } from 'lucide-react';
import { TrackForm } from '@/components/transport/TrackParcel';

export const metadata: Metadata = {
  title: 'Track a delivery',
  description: 'Enter the tracking number the business gave you to see where your delivery is.',
};

/** Enter a tracking number (Transport & Logistics audit F-003). */
export default function Page() {
  return (
    <main className="mx-auto max-w-md px-4 py-10 space-y-6">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2"><PackageSearch className="w-6 h-6 text-primary" aria-hidden="true" /> Track a delivery</h1>
      <TrackForm />
    </main>
  );
}
