/**
 * "Before you publish" (owner decision 29 Nov 2026), builder A: risky wording
 * warns while typing and never blocks; the checklist dialog lists the site's
 * topics with guide links and saves the acknowledgements before publishing
 * again; the guide pages say they are a draft awaiting legal review.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, apiFetch: vi.fn() }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (_route: string, fallback = true) => fallback }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); }, useRouter: () => ({ push: vi.fn() }) }));

import BuilderForm from '@/components/showroom/BuilderForm';
import PublishChecklistDialog from '@/components/showroom/PublishChecklistDialog';
import GuideIndex from '@/app/guide/page';
import GuidePage, { generateStaticParams } from '@/app/guide/[slug]/page';
import { GUIDE, GUIDE_STATUS } from '@/lib/sellerGuide';
import { TOPICS, riskyPhrases, topicsFor } from '@/lib/contentRules';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

beforeEach(() => { http.post.mockReset(); });

describe('content rules', () => {
  it('finds risky wording but not ordinary phrases', () => {
    expect(riskyPhrases('The best kitfo in Addis').map((h) => h.phrase)).toEqual(['best']);
    expect(riskyPhrases('Best regards from our team')).toEqual([]);
    expect(riskyPhrases('Shisha nights every Friday')[0].topic).toBe('tobacco');
    expect(riskyPhrases('Fresh injera daily')).toEqual([]);
  });

  it('does not warn on ordinary shop and service wording (template scan, 1 Dec 2026)', () => {
    for (const ok of ['Teff flour 5 kg', 'Cement 50 kg', 'Shop our best sellers', 'Best Value', 'Best before 12 Dec',
      'Teeth whitening', 'Hair bleaching and colour', '100% cotton', 'Health check-up', 'Secure parking']) {
      expect(riskyPhrases(ok), ok).toEqual([]);
    }
    for (const bad of ['Lose 10 kg in a month', 'Skin whitening cream', 'Lightening soap for your skin', '100% guaranteed results', 'Fat burner tea', 'The best salon in Bole']) {
      expect(riskyPhrases(bad).length, bad).toBeGreaterThan(0);
    }
  });

  it('chooses topics from the business and the sections', () => {
    expect(topicsFor({ main_category: 'Food & Beverage', type: 'Craft Brewery' }, [{ type: 'gallery' }]))
      .toEqual(['responsibility', 'alcohol', 'client_photos', 'food']);
  });

  it('none of the 300 starter templates warns its owner about our own wording', () => {
    const strings = (v: unknown, acc: string[] = []): string[] => { if (typeof v === 'string') acc.push(v); else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, acc)); return acc; };
    const hits: string[] = [];
    let types = 0;
    for (const c of BUSINESS_TAXONOMY) for (const sc of c.subcategories) for (const t of sc.types) {
      types++;
      for (const sample of getShowroomTemplateSamples(t, c.name, {})) for (const str of strings(sample.formData)) for (const h of riskyPhrases(str)) hits.push(`${t}: "${h.phrase}" in "${str}"`);
    }
    expect(types).toBe(300);
    expect(hits).toEqual([]);
  });

  it('has a guide page for every topic', () => {
    expect(GUIDE.map((g) => g.topic).sort()).toEqual(TOPICS.map((t) => t.id).sort());
    for (const g of GUIDE) expect(g.sources.length).toBeGreaterThan(0);
  });
});

describe('warnings while typing', () => {
  it('warns under a text field with a link to the guide, without blocking', () => {
    render(<BuilderForm activeSections={['hero']} formData={{ title: 'No. 1 salon, results guaranteed' }} onChange={vi.fn()} />);
    const warning = screen.getByTestId('wording-warning');
    expect(warning.textContent).toMatch(/guaranteed/);
    expect(warning.querySelector('a')?.getAttribute('href')).toBe('/guide/honest-advertising');
    const field = screen.getByDisplayValue('No. 1 salon, results guaranteed');
    expect(field.getAttribute('aria-describedby')).toContain('-wording');
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });

  it('says nothing for ordinary wording', () => {
    render(<BuilderForm activeSections={['hero']} formData={{ title: 'Selam Salon' }} onChange={vi.fn()} />);
    expect(screen.queryByTestId('wording-warning')).toBeNull();
  });
});

describe('Before you publish dialog', () => {
  const topics = [
    { id: 'responsibility' as const, acknowledged: false },
    { id: 'client_photos' as const, acknowledged: false },
    { id: 'payments' as const, acknowledged: true },
  ];

  it('needs every topic ticked, saves them, then publishes again', async () => {
    http.post.mockResolvedValue({ data: { acknowledged: 2 } });
    const onConfirmed = vi.fn();
    render(<PublishChecklistDialog open businessId="b1" topics={topics} phrases={riskyPhrases('The best salon')} onOpenChange={vi.fn()} onConfirmed={onConfirmed} />);
    expect(screen.getByTestId('publish-checklist-phrases').textContent).toMatch(/best/);
    expect(screen.getAllByText('Read the guide').map((a) => a.closest('a')?.getAttribute('href'))).toEqual(['/guide/your-responsibility', '/guide/client-photos']);
    expect(screen.getByText(/Already confirmed: Prices and payments/)).toBeTruthy();
    const confirm = screen.getByTestId('publish-checklist-confirm') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('You are responsible for your website'));
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Photos of clients'));
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(onConfirmed).toHaveBeenCalled());
    expect(http.post).toHaveBeenCalledWith('/api/businesses/b1/acknowledgements', { topics: ['responsibility', 'client_photos'] });
  });

  it('does not publish when saving fails', async () => {
    http.post.mockRejectedValue({ message: 'Forbidden' });
    const onConfirmed = vi.fn();
    render(<PublishChecklistDialog open businessId="b1" topics={topics.slice(0, 1)} phrases={[]} onOpenChange={vi.fn()} onConfirmed={onConfirmed} />);
    fireEvent.click(screen.getByLabelText('You are responsible for your website'));
    fireEvent.click(screen.getByTestId('publish-checklist-confirm'));
    await waitFor(() => expect(http.post).toHaveBeenCalled());
    expect(onConfirmed).not.toHaveBeenCalled();
  });
});

describe('guide pages', () => {
  it('lists every page and says it is a draft', () => {
    render(<GuideIndex />);
    expect(screen.getByTestId('guide-status').textContent).toContain(GUIDE_STATUS);
    for (const t of TOPICS) expect(screen.getByText(t.title)).toBeTruthy();
  });

  it('renders a topic page with its sources', async () => {
    expect(generateStaticParams()).toHaveLength(TOPICS.length);
    render(await GuidePage({ params: Promise.resolve({ slug: 'alcohol' }) }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Alcohol');
    expect(screen.getByTestId('guide-sources').querySelectorAll('a').length).toBeGreaterThan(0);
    expect(screen.getByText(/not legal advice/)).toBeTruthy();
  });

  it('is not found for an unknown page', async () => {
    await expect(GuidePage({ params: Promise.resolve({ slug: 'nope' }) })).rejects.toThrow('NOT_FOUND');
  });
});
