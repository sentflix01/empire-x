/**
 * Every place that shows a sample photo credits it (owner, 14 Dec 2026): the
 * credit line under each template card and at the foot of Studio's preview,
 * for Unsplash photos and Wikimedia Commons photos (author, licence, source).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/samplePhotoCredits', () => ({
  SAMPLE_PHOTO_CREDITS: {
    'photo-1': { name: 'Ann Lee', username: 'annlee' },
    'photo-2': { name: 'Bo Chen', username: 'bochen' },
  },
}));
vi.mock('@/lib/sampleCommonsPhotos', async (orig) => ({
  ...(await orig<typeof import('@/lib/sampleCommonsPhotos')>()),
  COMMONS_PHOTOS: {
    'wm-1': { path: '4/4d/Krar.jpg', width: 3000, author: 'Abebe K.', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    'wm-2': { path: '1/1a/Teff.jpg', width: 800, author: 'Public Domain Author', license: 'Public domain', licenseUrl: '' },
  },
}));

import SamplePhotoCreditLine from '@/components/showroom/SamplePhotoCreditLine';
import { samplePhotoCredit, samplePhotoCredits } from '@/lib/samplePhotoCredit';
import { samplePhotosIn } from '@/lib/samplePhotos';
import { commonsPhotoUrl, smallCommonsPhoto, commonsPathOf } from '@/lib/sampleCommonsPhotos';
import { smallSamplePhoto } from '@/lib/templateFeedPreview';

const U1 = 'https://images.unsplash.com/photo-1?ixid=a&w=800&nb-sample=1';
const U1b = 'https://images.unsplash.com/photo-1?ixid=a&w=320&nb-sample=1';
const U2 = 'https://images.unsplash.com/photo-2?ixid=b&w=800&nb-sample=1';
const KRAR = { path: '4/4d/Krar.jpg', width: 3000, author: 'Abebe K.', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const W1 = commonsPhotoUrl(KRAR, 800);
const W2 = 'https://upload.wikimedia.org/wikipedia/commons/1/1a/Teff.jpg?nb-sample=1';

describe('Commons photo addresses', () => {
  it('uses the thumbnail widths Wikimedia serves, keeps the sample marker, and never asks beyond the original', () => {
    expect(W1).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Krar.jpg/960px-Krar.jpg?nb-sample=1');
    expect(commonsPhotoUrl(KRAR, 1600)).toContain('/1920px-Krar.jpg');
    expect(commonsPhotoUrl({ ...KRAR, width: 900 }, 1200)).toBe('https://upload.wikimedia.org/wikipedia/commons/4/4d/Krar.jpg?nb-sample=1');
    expect(commonsPathOf(W1)).toBe('4/4d/Krar.jpg');
    expect(commonsPathOf(W2)).toBe('1/1a/Teff.jpg');
  });
  it('loads them smaller on the template cards, never larger', () => {
    expect(smallCommonsPhoto(W1, 320)).toContain('/330px-Krar.jpg?nb-sample=1');
    expect(smallSamplePhoto(W1, 400)).toContain('/500px-Krar.jpg?nb-sample=1');
    expect(smallSamplePhoto(W1, 1200)).toBe(W1);
    expect(smallSamplePhoto(W2, 320)).toBe(W2);
  });
});

describe('sample photo credits', () => {
  it('credits a Commons photo with its author, licence and file page', () => {
    expect(samplePhotoCredit(W1)).toEqual({
      name: 'Abebe K.', profileUrl: 'https://commons.wikimedia.org/wiki/File:Krar.jpg', source: 'Wikimedia Commons',
      sourceUrl: 'https://commons.wikimedia.org/', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    });
    expect(samplePhotoCredit(W1.replace('?nb-sample=1', ''))).toBeNull();
  });
  it('names each photographer once, in order', () => {
    expect(samplePhotoCredits([U1, U1b, W1, U2, 'https://x.test/me.jpg']).map((c) => c.name)).toEqual(['Ann Lee', 'Abebe K.', 'Bo Chen']);
    expect(samplePhotosIn([{ type: 'hero', heroImage: U1 }, { items: [{ photo: W1 }, { photo: '/uploads/me.jpg' }, { photo: U1 }] }])).toEqual([U1, W1]);
  });
  it('renders one line with a link for each photographer, licence and source', () => {
    render(<SamplePhotoCreditLine urls={[U1, U2, W1, W2]} />);
    const line = screen.getByTestId('sample-photo-credits');
    expect(line.textContent).toBe('Photos: Ann Lee and Bo Chen on Unsplash; Abebe K. (CC BY-SA 4.0) and Public Domain Author (Public domain) on Wikimedia Commons.');
    expect(within(line).getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('rel', 'license noopener noreferrer');
    expect(within(line).getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute('href', 'https://commons.wikimedia.org/');
    for (const a of within(line).getAllByRole('link')) expect(a).toHaveAttribute('target', '_blank');
  });
  it('says "Photo" for one, and renders nothing without a credited sample photo', () => {
    const { container, rerender } = render(<SamplePhotoCreditLine urls={[U1]} />);
    expect(container.textContent).toBe('Photo: Ann Lee on Unsplash.');
    rerender(<SamplePhotoCreditLine urls={['/uploads/me.jpg']} />);
    expect(container.textContent).toBe('');
  });
});
