import { findSamplePhotos, isSamplePhoto } from '../lib/samplePhotos';

const SAMPLE = 'https://images.unsplash.com/photo-1?auto=format&w=1200&nb-sample=1';

describe('sample photos (owner decision 10 Dec 2026)', () => {
  it('recognises only marked https photos', () => {
    expect(isSamplePhoto(SAMPLE)).toBe(true);
    expect(isSamplePhoto('https://images.unsplash.com/photo-1?w=1200')).toBe(false);
    expect(isSamplePhoto('/uploads/me.jpg')).toBe(false);
    expect(isSamplePhoto(42)).toBe(false);
  });

  it('names where each sample photo still is', () => {
    const sections = [
      { type: 'hero', title: 'Selam Shop', heroImage: SAMPLE },
      { type: 'items', items: [{ name: 'Linen shirt', photo: SAMPLE }, { name: 'Scarf', photo: '/uploads/scarf.jpg' }] },
      { type: 'gallery', galleryImages: [{ url: SAMPLE, caption: 'Shop' }, { url: SAMPLE }] },
      { type: 'about', aboutImage: '/uploads/me.jpg' },
    ];
    expect(findSamplePhotos(sections)).toEqual(['Top of your page', 'Products: Linen shirt', 'Photo gallery']);
    expect(findSamplePhotos(JSON.stringify(sections))).toHaveLength(3);
  });

  it('finds nothing in a site with its own photos, or in bad input', () => {
    expect(findSamplePhotos([{ type: 'about', aboutImage: '/uploads/me.jpg' }])).toEqual([]);
    expect(findSamplePhotos('not json')).toEqual([]);
    expect(findSamplePhotos(null)).toEqual([]);
  });
});
