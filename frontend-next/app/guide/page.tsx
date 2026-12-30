import type { Metadata } from 'next';
import Link from 'next/link';
import GuideLayout from '@/components/guide/GuideLayout';
import { GUIDE } from '@/lib/sellerGuide';
import { TOPICS } from '@/lib/contentRules';

export const metadata: Metadata = {
  title: 'Rules for your website · Nodbusiness',
  description: 'What to check before you publish: advertising, health, alcohol, photos, bookings, payments and more.',
};

/** Index of the guide pages each "Before you publish" topic links to. */
export default function Page() {
  return (
    <GuideLayout title="Rules for your website">
      <p className="text-sm">Before you publish, Nodbusiness shows you which of these topics your website touches. Read each one: you will be asked to confirm that you have read it and that you are responsible for your content.</p>
      <ul data-page-guide="rules-list" className="divide-y divide-border/50 rounded-2xl border border-border/50" data-testid="guide-index">
        {GUIDE.map((g) => (
          <li key={g.slug} className="p-4">
            <Link href={`/guide/${g.slug}`} className="font-semibold text-primary underline-offset-2 hover:underline">{g.title}</Link>
            <p className="text-sm text-muted-foreground">{TOPICS.find((t) => t.id === g.topic)?.summary}</p>
          </li>
        ))}
      </ul>
    </GuideLayout>
  );
}
