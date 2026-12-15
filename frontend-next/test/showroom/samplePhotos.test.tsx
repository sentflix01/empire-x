/**
 * Sample photos in templates are examples only (owner decision 10 Dec 2026):
 * Studio marks each one, Publish names where they still are, and the rule is
 * the same one the server enforces (backend/lib/samplePhotos.ts).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/uploadFile', () => ({ uploadFile: vi.fn() }));
vi.mock('@/lib/samplePhotoCredits', () => ({ SAMPLE_PHOTO_CREDITS: { 'photo-1504674900247-0877df9cc836': { name: 'Brooke Lark', username: 'brookelark' } } }));

import { findSamplePhotos, isSamplePhoto, samplePhotoMessage } from '@/lib/samplePhotos';
import { samplePhotoCredit } from '@/lib/samplePhotoCredit';
import PhotoField from '@/components/showroom/PhotoField';
import SafeImage from '@/components/ui/SafeImage';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import { getSectionType, SECTION_TYPES } from '@/lib/builderSections';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

// The server copy is loaded by path at run time, not imported statically: the Vercel preview builds
// frontend-next/ alone (no backend/), and `next build` type-checks test files as well.
const SERVER_SAMPLE_PHOTOS = 'samplePhotos';
const { findSamplePhotos: serverFind, isSamplePhoto: serverIs } =
  (await import(`../../../backend/lib/${SERVER_SAMPLE_PHOTOS}.ts`)) as Pick<typeof import('@/lib/samplePhotos'), 'findSamplePhotos' | 'isSamplePhoto'>;

const SAMPLE = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=82&nb-sample=1';
const SECTIONS = [
  { type: 'hero', title: 'Selam Café', heroImage: SAMPLE },
  { type: 'about', aboutImage: '/uploads/me.jpg' },
  { type: 'items', items: [{ name: 'Macchiato', photo: SAMPLE }, { name: 'Bread', photo: 'https://cdn.example.test/bread.jpg' }] },
  { type: 'gallery', galleryImages: [{ url: SAMPLE }] },
];

describe('sample photos', () => {
  it('finds the same places as the server', () => {
    expect(findSamplePhotos(SECTIONS)).toEqual(['Top of your page', 'Things you sell: Macchiato', 'Photos']);
    expect(findSamplePhotos(SECTIONS)).toEqual(serverFind(SECTIONS));
    for (const v of [SAMPLE, SAMPLE.replace('&nb-sample=1', ''), 'http://x/?nb-sample=1', 'https://x/?NB-SAMPLE=1', 'https://x/?nb-sample=10', null, 5]) expect(isSamplePhoto(v)).toBe(serverIs(v));
  });

  it('loads Unsplash photos straight from Unsplash, not through the image optimizer', () => {
    const { container } = render(<div style={{ position: 'relative' }}><SafeImage src={SAMPLE} alt="" /></div>);
    expect(container.querySelector('img')!.getAttribute('src')).toBe(SAMPLE);
  });

  // Tenth review: public website pages load lib/samplePhotos.ts, so it must not pull in the photo data.
  it('keeps the photo credits and library out of the module public pages load', async () => {
    const src = (await import('node:fs')).readFileSync('lib/samplePhotos.ts', 'utf8');
    expect(src).not.toMatch(/samplePhotoCredits|samplePhotoLibrary/);
  });

  // Ninth review (11 Dec 2026): the server names every section as Studio does.
  it.each(SECTION_TYPES.map((t) => t.key))('the server names %s as Studio does', (key) => {
    const one = [{ type: key, image: SAMPLE }];
    expect(serverFind(one)).toEqual([getSectionType(key)!.label]);
  });

  it('says where they are, briefly', () => {
    expect(samplePhotoMessage(['Top of your page'])).toContain('(Top of your page)');
    expect(samplePhotoMessage(['a', 'b', 'c', 'd', 'e', 'f'])).toContain('and 2 more');
  });

  it('marks a sample photo in Studio and credits the photographer', () => {
    expect(samplePhotoCredit(SAMPLE)).toMatchObject({ name: 'Brooke Lark', source: 'Unsplash', profileUrl: 'https://unsplash.com/@brookelark?utm_source=nodbusiness&utm_medium=referral' });
    render(<PhotoField id="p" label="Photo" value={SAMPLE} onChange={() => {}} />);
    const note = screen.getByTestId('sample-photo');
    expect(note.textContent).toMatch(/Sample photo.*example only/);
    expect(screen.getByRole('link', { name: 'Brooke Lark' }).getAttribute('href')).toContain('unsplash.com/@brookelark');
  });

  it('shows no mark on the owner\'s own photo', () => {
    render(<PhotoField id="q" label="Photo" value="/uploads/me.jpg" onChange={() => {}} />);
    expect(screen.queryByTestId('sample-photo')).toBeNull();
  });

  it('offers a background photo at the top of the page, with white text on a dark wash', () => {
    expect(getSectionType('hero')?.fields.find((f) => f.key === 'heroImage')?.type).toBe('image');
    const { container } = render(<SectionRenderer section={{ type: 'hero', title: 'Selam Café', heroImage: 'https://cdn.example.test/cafe.jpg' }} sectionIndex={0} preview />);
    const hero = container.querySelector('[data-hero-photo]');
    expect(hero).not.toBeNull();
    expect(hero!.querySelector('img')).not.toBeNull();
    expect(hero!.querySelector('.bg-black\\/55')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Selam Café' }).className).toContain('text-white');
  });
});
