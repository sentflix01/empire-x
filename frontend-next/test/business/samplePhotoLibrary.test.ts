/**
 * The templates' example photos (DECISIONS 2026-12-11 and 2026-12-14): every
 * sample photo is an Unsplash address, or a Wikimedia Commons address under an
 * allowed licence, marked nb-sample=1 with a credited author; each
 * library entry fits a real type and item, and a sample that still has them
 * cannot be published.
 */
import { describe, it, expect } from 'vitest';
import { BUSINESS_TAXONOMY } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { SAMPLE_PHOTO_LIBRARY, SAMPLE_PHOTO_IDS, samplePhotoUrl, withSamplePhotos } from '@/lib/samplePhotoLibrary';
import { SAMPLE_PHOTO_CREDITS } from '@/lib/samplePhotoCredits';
import { findSamplePhotos, isSamplePhoto, samplePhotoId } from '@/lib/samplePhotos';
import { samplePhotoCredit } from '@/lib/samplePhotoCredit';
import { COMMONS_ITEMS, COMMONS_PHOTOS, FLICKR_PHOTOS } from '@/lib/sampleCommonsPhotos';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';

/** Categories whose 30 types all have their photos (grows as categories are done). */
const COVERED = ['Food & Beverage', 'Hospitality & Tourism', 'Beauty & Personal Care', 'Business & Commerce', 'Health & Medical', 'Professional Services', 'Education', 'Transport & Logistics', 'Construction & Trade', 'Agriculture & Farming'];

const TYPES = BUSINESS_TAXONOMY.flatMap((c) => c.subcategories.flatMap((s) => s.types.map((t) => ({ category: c.name, type: t }))));

function strings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => strings(n, out));
  else if (node && typeof node === 'object') Object.values(node).forEach((n) => strings(n, out));
  return out;
}

describe('sample photo library', () => {
  it('every photo address in every sample is a marked, credited Unsplash, Commons or Flickr photo', () => {
    const bad: string[] = [];
    for (const { category, type } of TYPES) {
      for (const sample of getShowroomTemplateSamples(type, category)) {
        for (const s of strings(sample.formData)) {
          if (!/unsplash|wikimedia|staticflickr|nb-sample/i.test(s)) continue;
          const where = `${type} / ${sample.id}: ${s.slice(0, 80)}`;
          const commons = /^https:\/\/(upload\.wikimedia\.org\/wikipedia\/commons|live\.staticflickr\.com)\//.test(s);
          if (!commons && !/^https:\/\/images\.unsplash\.com\/(flagged\/)?photo-/.test(s)) bad.push(`${where}: not an Unsplash, Commons or Flickr photo`);
          if (!isSamplePhoto(s) || !s.includes('nb-sample=1')) bad.push(`${where}: no nb-sample=1 marker`);
          if (!commons && !/[?&]ixid=/.test(s)) bad.push(`${where}: no ixid`);
          if (!samplePhotoCredit(s)) bad.push(`${where}: no credit`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('Commons and Flickr photos have an allowed licence, an author and a used entry, and fill only items without an Unsplash photo', () => {
    const allowed = /^(Public domain|CC0( 1\.0)?|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0))$/;
    const used = new Set(Object.values(COMMONS_ITEMS).flatMap((items) => Object.values(items)));
    const open = [
      ...Object.entries(COMMONS_PHOTOS).map(([id, p]) => [id, p, 'Wikimedia Commons'] as const),
      ...Object.entries(FLICKR_PHOTOS).map(([id, p]) => [id, p, 'Flickr'] as const),
    ];
    for (const [id, p, source] of open) {
      expect(p.license, id).toMatch(allowed);
      expect(p.license, id).not.toMatch(/NC|ND/);
      expect(p.author.trim(), id).not.toBe('');
      if (!/^(Public domain|CC0)/.test(p.license)) expect(p.licenseUrl, id).toMatch(/^https:\/\/creativecommons\.org\//);
      expect(used.has(id), `${id} is not used`).toBe(true);
      expect(samplePhotoCredit(samplePhotoUrl(id, 800))).toMatchObject({ source, name: p.author, license: p.license });
    }
    for (const [id, p] of Object.entries(FLICKR_PHOTOS)) expect(id).toBe(`fl-${p.id}`);
    for (const [type, items] of Object.entries(COMMONS_ITEMS)) {
      const own = new Set(Object.keys(SAMPLE_PHOTO_LIBRARY[type]?.items ?? {}).map((k) => k.toLowerCase()));
      for (const [item, id] of Object.entries(items)) {
        expect(COMMONS_PHOTOS[id] ?? FLICKR_PHOTOS[id], `${type} / ${item}`).toBeTruthy();
        expect(own.has(item.toLowerCase()), `${type} / ${item} already has an Unsplash photo`).toBe(false);
      }
    }
  });

  it('every library photo has a credit, and every credit is used', () => {
    const used = new Set(SAMPLE_PHOTO_IDS.filter((id) => !COMMONS_PHOTOS[id] && !FLICKR_PHOTOS[id]).map((id) => samplePhotoId(samplePhotoUrl(id, 800))));
    expect([...used].filter((p) => !p || !SAMPLE_PHOTO_CREDITS[p])).toEqual([]);
    expect(Object.keys(SAMPLE_PHOTO_CREDITS).filter((p) => !used.has(p))).toEqual([]);
    for (const c of Object.values(SAMPLE_PHOTO_CREDITS)) { expect(c.name.trim()).not.toBe(''); expect(c.username).toMatch(/^[A-Za-z0-9_-]+$/); }
  });

  it('each library entry is a real type, and each item photo matches an item of that type', () => {
    const names = new Map(TYPES.map((t) => [t.type, t.category]));
    const problems: string[] = [];
    for (const [type, lib] of Object.entries(SAMPLE_PHOTO_LIBRARY)) {
      const category = names.get(type);
      if (!category) { problems.push(`${type}: not a business type`); continue; }
      const itemNames = new Set(getShowroomTemplateSamples(type, category).flatMap((x) =>
        ['items', 'dishes', 'services', 'portfolio', 'units', 'animals', 'vehicles'].flatMap((k) =>
          (Array.isArray(x.formData[k]) ? x.formData[k] : []).map((e: Record<string, unknown>) => String(e?.name ?? e?.title ?? '').trim().toLowerCase()))));
      const items = { ...COMMONS_ITEMS[type], ...lib.items };
      for (const item of Object.keys(items)) if (!itemNames.has(item.toLowerCase())) problems.push(`${type}: no item "${item}"`);
      for (const id of [lib.hero, lib.about, ...(lib.gallery ?? []), ...Object.values(items)]) if (id && !SAMPLE_PHOTO_IDS.includes(id)) problems.push(`${type}: unknown photo ${id}`);
      if (lib.gallery && lib.gallery.length % 3) problems.push(`${type}: gallery of ${lib.gallery.length} (the grid has 3 columns)`);
      const ids = [lib.hero, lib.about, ...(lib.gallery ?? []), ...Object.values(items)].filter(Boolean);
      if (new Set(ids).size !== ids.length) problems.push(`${type}: a photo is used twice`);
    }
    expect(problems).toEqual([]);
  });

  it('covered categories have a top-of-page photo for every type, and those samples cannot be published', () => {
    for (const { category, type } of TYPES.filter((t) => COVERED.includes(t.category))) {
      expect(SAMPLE_PHOTO_LIBRARY[type]?.hero, type).toBeTruthy();
      for (const sample of getShowroomTemplateSamples(type, category)) {
        expect(isSamplePhoto(sample.formData.heroImage), `${type} ${sample.id}`).toBe(true);
        const places = findSamplePhotos(serializeShowroomSections(sample.activeSections, sample.formData));
        expect(places, `${type} ${sample.id}`).toContain('Top of your page');
      }
    }
  });

  it('keeps photos the sample already has and does not change the input', () => {
    const type = Object.keys(SAMPLE_PHOTO_LIBRARY)[0];
    const input = { heroImage: '/uploads/mine.jpg', items: [{ name: 'x', photo: '/uploads/x.jpg' }], galleryImages: [] };
    const out = withSamplePhotos(type, input);
    expect(out.heroImage).toBe('/uploads/mine.jpg');
    expect(out.items[0].photo).toBe('/uploads/x.jpg');
    expect(input.galleryImages).toEqual([]);
    expect(withSamplePhotos('Not a type', input)).toBe(input);
  });

  // Local-stack check, 11 Dec 2026: a Starter sample without an About section
  // still carried an About sample photo, which became the share picture
  // (cover_image) that the owner could neither see nor remove in Studio.
  it('puts About and gallery photos only into samples that show those sections', () => {
    const hidden: string[] = [];
    for (const { category, type } of TYPES) {
      for (const sample of getShowroomTemplateSamples(type, category)) {
        const gallery = Array.isArray(sample.formData.galleryImages) ? sample.formData.galleryImages : [];
        if (isSamplePhoto(sample.formData.aboutImage) && !sample.activeSections.includes('about')) hidden.push(`${type} ${sample.id}: About`);
        if (gallery.some((g: { url?: unknown }) => isSamplePhoto(g?.url)) && !sample.activeSections.includes('gallery')) hidden.push(`${type} ${sample.id}: gallery`);
      }
    }
    expect(hidden).toEqual([]);
    const type = Object.keys(SAMPLE_PHOTO_LIBRARY).find((t) => SAMPLE_PHOTO_LIBRARY[t].about && SAMPLE_PHOTO_LIBRARY[t].gallery?.length)!;
    expect(withSamplePhotos(type, {}, ['hero']).aboutImage).toBeUndefined();
    expect(isSamplePhoto(withSamplePhotos(type, {}, ['hero', 'about', 'gallery']).aboutImage)).toBe(true);
  });
});
