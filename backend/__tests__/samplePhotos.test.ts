import { findSamplePhotos, findSampleSiteImages, isSamplePhoto } from '../lib/samplePhotos';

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
    expect(findSamplePhotos(sections)).toEqual(['Top of your page', 'Things you sell: Linen shirt', 'Photos']);
    expect(findSamplePhotos(JSON.stringify(sections))).toHaveLength(3);
  });

  it('finds nothing in a site with its own photos, or in bad input', () => {
    expect(findSamplePhotos([{ type: 'about', aboutImage: '/uploads/me.jpg' }])).toEqual([]);
    expect(findSamplePhotos('not json')).toEqual([]);
    expect(findSamplePhotos(null)).toEqual([]);
  });

  // Ninth review (11 Dec 2026).
  it('reads the marker as its own parameter, in any case', () => {
    expect(isSamplePhoto('https://x.test/a.jpg?NB-SAMPLE=1')).toBe(true);
    expect(isSamplePhoto('https://x.test/a.jpg?w=1&nb-sample=1#top')).toBe(true);
    expect(isSamplePhoto('https://x.test/a.jpg?nb-sample=10')).toBe(false);
    expect(isSamplePhoto('https://x.test/a.jpg?xnb-sample=1')).toBe(false);
  });

  it('checks the share picture and logo too', () => {
    expect(findSampleSiteImages({ cover_image: SAMPLE, logo_url: SAMPLE })).toEqual(['Share picture (from the top photo, About or the gallery)', 'Logo']);
    expect(findSampleSiteImages({ cover_image: '/uploads/me.jpg', logo_url: null })).toEqual([]);
  });

  it('names a section without a photo entry by its Studio name', () => {
    expect(findSamplePhotos([{ type: 'caseStudies', items: [{ title: 'Bank', image: SAMPLE }] }])).toEqual(['Success stories: Bank']);
  });
});
