import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GuideLayout from '@/components/guide/GuideLayout';
import { GUIDE, guideBySlug } from '@/lib/sellerGuide';

export function generateStaticParams() {
  return GUIDE.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = guideBySlug(slug);
  return g ? { title: `${g.title} · Rules for your website`, description: g.rule } : { title: 'Not found' };
}

/** One guide page: the rule, what you must do, what the platform does, sources. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) notFound();
  const external = (url: string) => /^https?:/.test(url);
  return (
    <GuideLayout title={g.title}>
      <section aria-labelledby="rule" className="space-y-2">
        <h2 id="rule" className="font-semibold">The rule</h2>
        <p className="text-sm leading-relaxed">{g.rule}</p>
      </section>
      <section aria-labelledby="must" className="space-y-2">
        <h2 data-page-guide="rule-must" id="must" className="font-semibold">What you must do</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{g.mustDo.map((m) => <li key={m}>{m}</li>)}</ul>
      </section>
      <section aria-labelledby="platform" className="space-y-2">
        <h2 data-page-guide="rule-platform" id="platform" className="font-semibold">What Nodbusiness does</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{g.platformDoes.map((m) => <li key={m}>{m}</li>)}</ul>
      </section>
      <section aria-labelledby="sources" className="space-y-2">
        <h2 data-page-guide="rule-sources" id="sources" className="font-semibold">Sources</h2>
        <ul className="space-y-1 text-sm" data-testid="guide-sources">
          {g.sources.map((s) => (
            <li key={s.url}><a href={s.url} className="text-primary underline" {...(external(s.url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{s.label}</a></li>
          ))}
        </ul>
      </section>
    </GuideLayout>
  );
}
